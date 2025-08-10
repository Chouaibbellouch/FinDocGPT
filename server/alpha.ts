import fetch from 'node-fetch'

export type DailyPoint = { date: string; close: number }

// Fetch using TIME_SERIES_DAILY per requirements
export async function fetchDailyAdjusted(symbol: string, apiKey: string): Promise<DailyPoint[]> {
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`AV HTTP ${res.status}`)
  const json = await res.json()
  if (json.Note || json.Information) {
    const m = json.Note || json.Information
    const err = new Error(String(m))
    ;(err as any).throttled = true
    throw err
  }
  if (json['Error Message']) throw new Error(json['Error Message'])
  const series = json['Time Series (Daily)'] as Record<string, any>
  if (!series) throw new Error('No series in response')
  const points = Object.entries(series)
    .map(([date, o]) => ({ date, close: Number((o as any)['4. close']) }))
    .filter((p) => Number.isFinite(p.close))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  return points
}

