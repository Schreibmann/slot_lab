export type SymbolId =
  | 'CHERRY'
  | 'LEMON'
  | 'GRAPE'
  | 'BELL'
  | 'CLOVER'
  | 'SEVEN'
  | 'WILD'
  | 'SCATTER'

export const SYMBOL_CHERRY: SymbolId = 'CHERRY'
export const SYMBOL_LEMON: SymbolId = 'LEMON'
export const SYMBOL_GRAPE: SymbolId = 'GRAPE'
export const SYMBOL_BELL: SymbolId = 'BELL'
export const SYMBOL_CLOVER: SymbolId = 'CLOVER'
export const SYMBOL_SEVEN: SymbolId = 'SEVEN'
export const SYMBOL_WILD: SymbolId = 'WILD'
export const SYMBOL_SCATTER: SymbolId = 'SCATTER'

export const SYMBOL_APPEND_ORDER: readonly SymbolId[] = [
  SYMBOL_CHERRY,
  SYMBOL_LEMON,
  SYMBOL_GRAPE,
  SYMBOL_BELL,
  SYMBOL_CLOVER,
  SYMBOL_SEVEN,
  SYMBOL_WILD,
  SYMBOL_SCATTER,
]

/** Reference weights per reel; each row sums to 100. */
export const REFERENCE_WEIGHTS: readonly (readonly number[])[] = [
  [24, 19, 15, 13, 11, 9, 6, 3],
  [20, 18, 16, 14, 12, 10, 6, 4],
  [18, 18, 15, 15, 12, 11, 7, 4],
]

export type SymbolRole = 'REGULAR' | 'WILD' | 'SCATTER'

export type SymbolMeta = {
  id: SymbolId
  label: string
  role: SymbolRole
}

export function defaultSymbolCatalog(): SymbolMeta[] {
  return [
    { id: SYMBOL_CHERRY, label: 'Вишня', role: 'REGULAR' },
    { id: SYMBOL_LEMON, label: 'Лимон', role: 'REGULAR' },
    { id: SYMBOL_GRAPE, label: 'Виноград', role: 'REGULAR' },
    { id: SYMBOL_BELL, label: 'Колокол', role: 'REGULAR' },
    { id: SYMBOL_CLOVER, label: 'Клевер', role: 'REGULAR' },
    { id: SYMBOL_SEVEN, label: 'Семёрка', role: 'REGULAR' },
    { id: SYMBOL_WILD, label: 'Wild', role: 'WILD' },
    { id: SYMBOL_SCATTER, label: 'Scatter', role: 'SCATTER' },
  ]
}
