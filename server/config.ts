import 'dotenv/config'

export type BackoffPlan = number[]

export type AppConfig = {
  quandlApiKey: string
  bootstrapSymbols: string[]
  modelTtlHours: number
  fetchStaggerSeconds: number
  maxRetries: number
  retryBackoffSeconds: BackoffPlan
  serverPort: number
}

function parseNumber(value: string | undefined, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function parseBackoff(value: string | undefined, fallback: BackoffPlan): BackoffPlan {
  if (!value) return fallback
  const arr = value
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
  return arr.length ? arr : fallback
}

export const config: AppConfig = {
  quandlApiKey: process.env.QUANDL_API_KEY || '',
  bootstrapSymbols: (process.env.BOOTSTRAP_SYMBOLS || '').split(',').map((s) => s.trim()).filter(Boolean),
  modelTtlHours: parseNumber(process.env.MODEL_TTL_HOURS, 12),
  fetchStaggerSeconds: parseNumber(process.env.FETCH_STAGGER_SECONDS, 2),
  maxRetries: parseNumber(process.env.MAX_RETRIES, 4),
  retryBackoffSeconds: parseBackoff(process.env.RETRY_BACKOFF_SECONDS, [30, 60, 120, 300]),
  serverPort: parseNumber(process.env.SERVER_PORT, 8787),
}

export function requireQuandlKey() {
  if (!config.quandlApiKey) {
    throw new Error('QUANDL_API_KEY is required. Set it in environment variables or .env')
  }
}

