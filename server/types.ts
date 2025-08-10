export type SymbolState = 'ready' | 'training' | 'pending-refresh' | 'error'

export type ModelMeta = {
  trainedAt: number // epoch ms
  modelAgeHours: number
  regR2Cv?: number
  hasClassifier?: boolean
}

export type SymbolStatus = {
  state: SymbolState
  meta?: ModelMeta
  failures?: number
  lastError?: string
}

