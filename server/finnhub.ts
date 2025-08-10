import fetch from 'node-fetch'
import { DailyPoint } from './alpha'

export type FinnhubQuote = {
  c: number // Current price
  d: number // Change
  dp: number // Percent change
  h: number // High price of the day
  l: number // Low price of the day
  o: number // Open price of the day
  pc: number // Previous close price
  t?: number // Timestamp
}

export async function fetchFinnhubQuote(symbol: string, apiKey: string): Promise<FinnhubQuote> {
  const url = new URL('https://finnhub.io/api/v1/quote')
  url.searchParams.set('symbol', symbol)
  url.searchParams.set('token', apiKey)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`)
  const json = (await res.json()) as any
  if (typeof json?.c !== 'number') {
    throw new Error('Unexpected Finnhub response')
  }
  return json as FinnhubQuote
}

type CandleResponse = {
  c: number[]
  h: number[]
  l: number[]
  o: number[]
  s: 'ok' | 'no_data'
  t: number[]
  v: number[]
}

export async function fetchFinnhubDailyPoints(symbol: string, daysBack: number, apiKey: string): Promise<DailyPoint[]> {
  const nowSec = Math.floor(Date.now() / 1000)
  const fromSec = nowSec - daysBack * 24 * 60 * 60
  const url = new URL('https://finnhub.io/api/v1/stock/candle')
  url.searchParams.set('symbol', symbol)
  url.searchParams.set('resolution', 'D')
  url.searchParams.set('from', String(fromSec))
  url.searchParams.set('to', String(nowSec))
  url.searchParams.set('token', apiKey)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`)
  const json = (await res.json()) as CandleResponse & { s?: string }
  if (json.s !== 'ok' || !Array.isArray(json.c) || !Array.isArray(json.t)) {
    // Gracefully return empty array when no data
    return []
  }
  const points: DailyPoint[] = json.t.map((ts, idx) => {
    const d = new Date(ts * 1000)
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { date: dateStr, close: Number(json.c[idx]) }
  })
  return points.filter((p) => Number.isFinite(p.close))
}

export async function fetchFinnhubIntradayPoints(
  symbol: string,
  resolution: string, // e.g., '60' for 60-minute
  fromSec: number,
  toSec: number,
  apiKey: string
): Promise<DailyPoint[]> {
  const url = new URL('https://finnhub.io/api/v1/stock/candle')
  url.searchParams.set('symbol', symbol)
  url.searchParams.set('resolution', resolution)
  url.searchParams.set('from', String(fromSec))
  url.searchParams.set('to', String(toSec))
  url.searchParams.set('token', apiKey)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`)
  const json = (await res.json()) as CandleResponse & { s?: string }
  if (json.s !== 'ok' || !Array.isArray(json.c) || !Array.isArray(json.t)) {
    return []
  }
  const points: DailyPoint[] = json.t.map((ts, idx) => {
    const d = new Date(ts * 1000)
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    return { date: dateStr, close: Number(json.c[idx]) }
  })
  return points.filter((p) => Number.isFinite(p.close))
}

