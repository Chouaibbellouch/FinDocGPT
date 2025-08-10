import { config } from './config'
import { fetchDailyAdjusted } from './alpha'
import { fetchFinnhubDailyPoints } from './finnhub'
import { readMeta, writeModel } from './cache'
import { trainModel } from './trainer'
import { registry } from './state'

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

async function trainSymbol(symbol: string) {
  registry.upsert(symbol, { state: 'training', lastError: undefined })
  try {
    // Prefer Finnhub candles if API key is present; otherwise fallback to Alpha Vantage
    const points = config.finnhubKey
      ? await fetchFinnhubDailyPoints(symbol, 240, config.finnhubKey)
      : await fetchDailyAdjusted(symbol, config.alphaVantageKey)
    const model = trainModel(symbol, points)
    const meta = { trainedAt: Date.now(), regR2Cv: undefined, hasClassifier: false }
    await writeModel(symbol, model, meta)
    registry.upsert(symbol, { state: 'ready', meta: { ...meta, modelAgeHours: 0 } })
  } catch (e) {
    const msg = String((e as any)?.message || e)
    const throttled = Boolean((e as any)?.throttled)
    registry.upsert(symbol, { state: throttled ? 'pending-refresh' : 'error', lastError: msg })
    throw e
  }
}

export async function warmTrain(symbolsOverride?: string[]) {
  const symbols = (symbolsOverride && symbolsOverride.length)
    ? symbolsOverride.map((s) => s.toUpperCase())
    : config.bootstrapSymbols
  if (!symbols.length) return

  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i]
    try {
      const meta = await readMeta(symbol)
      if (meta && meta.modelAgeHours < config.modelTtlHours) {
        registry.upsert(symbol, { state: 'ready', meta })
        continue
      }

      let attempt = 0
      while (attempt <= config.maxRetries) {
        try {
          await trainSymbol(symbol)
          break
        } catch (e) {
          const throttled = Boolean((e as any)?.throttled)
          if (!throttled) {
            // non-throttle error, stop retrying
            break
          }
          const backoff = config.retryBackoffSeconds[Math.min(attempt, config.retryBackoffSeconds.length - 1)]
          attempt++
          await sleep(backoff * 1000)
        }
      }
    } finally {
      // stagger between symbols regardless of success/failure
      await sleep(config.fetchStaggerSeconds * 1000)
    }
  }
}

export function startScheduler() {
  // run every 6 hours by default (can be adjusted via env if needed)
  const intervalHours = Math.max(6, Math.min(12, config.modelTtlHours))
  const periodMs = intervalHours * 60 * 60 * 1000
  const timer = setInterval(async () => {
    for (const s of config.bootstrapSymbols) {
      try {
        const meta = await readMeta(s)
        if (!meta || meta.modelAgeHours >= config.modelTtlHours) {
          await warmTrain()
          break
        }
      } catch {
        // ignore and continue
      }
    }
  }, periodMs)
  return () => clearInterval(timer)
}

