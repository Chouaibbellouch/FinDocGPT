import express from 'express'
import cors from 'cors'
import fetch from 'node-fetch'
import { config, requireQuandlKey } from './config'
import { warmTrain, startScheduler } from './scheduler'
import { readMeta, readModel } from './cache'
import { registry } from './state'

async function main() {
  requireQuandlKey()

  const app = express()
  app.use(cors())
  app.use(express.json())

  // Health & status
  app.get('/status', async (_req, res) => {
    const statuses = Object.fromEntries(
      config.bootstrapSymbols.map((s) => [s, registry.get(s) || { state: 'pending-refresh' }])
    )
    res.json({
      symbols: statuses,
      server: {
        ready: true,
        modelTtlHours: config.modelTtlHours,
      },
    })
  })

  // Forecast uses cached model only; if stale, scheduler refreshes in background
  app.get('/forecast', async (req, res) => {
    const symbol = String(req.query.symbol || '').toUpperCase()
    if (!symbol) return res.status(400).json({ error: 'symbol required' })
    const meta = await readMeta(symbol)
    const model = await readModel(symbol)
    if (!model) return res.status(404).json({ error: 'warming up—try again soon' })
    res.json({ meta, model })
  })

  // Manual train endpoint
  app.post('/train', async (req, res) => {
    const symbol = String(req.body?.symbol || '').toUpperCase()
    const force = Boolean(req.body?.force)
    if (!symbol) return res.status(400).json({ error: 'symbol required' })
    if (force) {
      // kick a single-symbol warm train
      config.bootstrapSymbols = Array.from(new Set([symbol, ...config.bootstrapSymbols]))
      await warmTrain()
    }
    res.json({ ok: true })
  })

  // Quandl daily data endpoint
  app.get('/quandl/daily', async (req, res) => {
    try {
      const symbol = String(req.query.symbol || 'AAPL').toUpperCase()
      const days = Number(req.query.days ?? 240)

      if (!config.quandlApiKey) {
        return res.status(500).json({ error: 'QUANDL_API_KEY not set' })
      }

      // Try multiple Quandl dataset sources for US stocks
      const datasets = [
        `WIKI/${symbol}`, // Wiki EOD Stock Prices (legacy but might work)
        `EOD/${symbol}`,  // End of Day US Stock Prices
        `XNAS/${symbol}`, // NASDAQ
        `XNYS/${symbol}`, // NYSE
      ]

      let lastError = null
      
      for (const dataset of datasets) {
        try {
          const url = `https://www.quandl.com/api/v3/datasets/${dataset}.json?api_key=${config.quandlApiKey}&rows=${days}`
          
          // eslint-disable-next-line no-console
          console.log('[QUANDL] Trying dataset:', dataset, 'URL:', url)

          const r = await fetch(url)
          let responseText = ''
          
          try {
            responseText = await r.text()
            const j = JSON.parse(responseText)

            // eslint-disable-next-line no-console
            console.log('[QUANDL] Response status:', r.status, 'dataset found:', !!j.dataset, 'has data:', !!j.dataset?.data, 'rows:', j.dataset?.data?.length || 0)

            if (r.ok && j.dataset && j.dataset.data && j.dataset.data.length > 0) {
              // Map the data based on column names
              const columns = j.dataset.column_names || []
              const dateIdx = columns.findIndex((col: string) => col.toLowerCase().includes('date'))
              const openIdx = columns.findIndex((col: string) => col.toLowerCase().includes('open'))
              const highIdx = columns.findIndex((col: string) => col.toLowerCase().includes('high'))
              const lowIdx = columns.findIndex((col: string) => col.toLowerCase().includes('low'))
              const closeIdx = columns.findIndex((col: string) => col.toLowerCase().includes('close'))
              const volumeIdx = columns.findIndex((col: string) => col.toLowerCase().includes('volume'))

              const points = j.dataset.data.map((row: any[]) => ({
                t: new Date(row[dateIdx] || row[0]).getTime() / 1000,
                o: Number(row[openIdx] || row[1]) || 0,
                h: Number(row[highIdx] || row[2]) || 0,
                l: Number(row[lowIdx] || row[3]) || 0,
                c: Number(row[closeIdx] || row[4]) || 0,
                v: Number(row[volumeIdx] || row[5]) || 0,
              })).filter((p: any) => p.c > 0) // Filter out invalid data

              return res.json({ source: 'quandl', dataset, symbol, points })
            }
            
            lastError = j
          } catch (parseError) {
            // eslint-disable-next-line no-console
            console.log('[QUANDL] JSON parse failed, response was:', responseText.substring(0, 200))
            lastError = { parseError: String(parseError), response: responseText.substring(0, 500) }
          }
        } catch (fetchError) {
          lastError = fetchError
        }
      }

      // If all datasets failed, return the last error
      return res.status(404).json({ 
        error: 'No valid Quandl dataset found for symbol', 
        symbol, 
        datasets_tried: datasets,
        last_error: lastError 
      })

    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[QUANDL] Error:', e)
      return res.status(500).json({ error: 'failed_to_fetch_quandl', details: String(e) })
    }
  })

  const server = app.listen(config.serverPort, async () => {
    // kick off warm-train on boot (non-blocking)
    warmTrain().catch(() => {})
    // scheduler
    startScheduler()
    // eslint-disable-next-line no-console
    console.log(`Server listening on http://localhost:${config.serverPort}`)
  })

  process.on('SIGINT', () => server.close())
  process.on('SIGTERM', () => server.close())
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})