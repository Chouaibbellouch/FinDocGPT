import { DailyPoint } from './alpha'

export type TrainedModel = {
  symbol: string
  mean: number
  lastClose: number
  horizonDays: number
}

export function buildFeatures(points: DailyPoint[]) {
  // Simple placeholder features: returns close values
  return points.map((p) => p.close)
}

export function trainModel(symbol: string, points: DailyPoint[]): TrainedModel {
  // Placeholder: compute a mean model; replace with real training
  const values = buildFeatures(points)
  const mean = values.reduce((a, b) => a + b, 0) / Math.max(1, values.length)
  const lastClose = values[values.length - 1] ?? mean
  return { symbol, mean, lastClose, horizonDays: 14 }
}

