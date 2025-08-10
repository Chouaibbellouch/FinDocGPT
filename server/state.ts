import { SymbolStatus } from './types'

export class SymbolRegistry {
  private map = new Map<string, SymbolStatus>()

  get(symbol: string): SymbolStatus | undefined {
    return this.map.get(symbol.toUpperCase())
  }

  set(symbol: string, status: SymbolStatus) {
    this.map.set(symbol.toUpperCase(), status)
  }

  entries() {
    return Array.from(this.map.entries())
  }

  upsert(symbol: string, partial: Partial<SymbolStatus>) {
    const prev = this.get(symbol) || { state: 'pending-refresh' as const }
    this.set(symbol, { ...prev, ...partial })
  }
}

export const registry = new SymbolRegistry()

