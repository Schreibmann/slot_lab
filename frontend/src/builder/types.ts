export type WireRat = { num: number; den: number }

export type SymbolRole = 'REGULAR' | 'WILD' | 'SCATTER'

export type BuilderSymbol = {
  id: string
  label: string
  role: SymbolRole
}

export type ScatterTier = {
  minCount: number
  awardMult: number
  freeSpins: number
}

export type BuilderModel = {
  schemaVersion: string
  profileId: string
  geometry: { reelCount: number; visibleRows: number }
  mode: 'PAYLINES' | 'ALL_WAYS'
  symbols: BuilderSymbol[]
  /** Per-reel symbol counts; each reel must sum to 100. */
  stripCounts: [Record<string, number>, Record<string, number>, Record<string, number>]
  lines: Array<[number, number, number]>
  paytable: Record<string, WireRat>
  scatterTiers: ScatterTier[]
  freeSpinStandardMult: number
  allowScatterRetrigger: boolean
  payoutScale: WireRat
  capabilities: string[]
}

export type BuilderSectionId =
  | 'start'
  | 'name'
  | 'field'
  | 'symbols'
  | 'strips'
  | 'lines'
  | 'paytable'
  | 'features'
  | 'scale'
  | 'check'
  | 'chances'
  | 'publish'
  | 'play'

export const SECTION_NAV: Array<{ id: BuilderSectionId; label: string }> = [
  { id: 'start', label: 'Старт' },
  { id: 'name', label: 'Название' },
  { id: 'field', label: 'Поле' },
  { id: 'symbols', label: 'Символы' },
  { id: 'strips', label: 'Барабаны' },
  { id: 'lines', label: 'Линии' },
  { id: 'paytable', label: 'Выплаты' },
  { id: 'features', label: 'Бонусы' },
  { id: 'scale', label: 'Ставка и масштаб' },
  { id: 'check', label: 'Проверка' },
  { id: 'chances', label: 'Шансы' },
  { id: 'publish', label: 'Публикация' },
  { id: 'play', label: 'Играть' },
]

export const DEFAULT_SYMBOLS: BuilderSymbol[] = [
  { id: 'CHERRY', label: 'Вишня', role: 'REGULAR' },
  { id: 'LEMON', label: 'Лимон', role: 'REGULAR' },
  { id: 'GRAPE', label: 'Виноград', role: 'REGULAR' },
  { id: 'BELL', label: 'Колокол', role: 'REGULAR' },
  { id: 'CLOVER', label: 'Клевер', role: 'REGULAR' },
  { id: 'SEVEN', label: 'Семёрка', role: 'REGULAR' },
  { id: 'WILD', label: 'Wild', role: 'WILD' },
  { id: 'SCATTER', label: 'Scatter', role: 'SCATTER' },
]

export const DEFAULT_PAYTABLE: Record<string, WireRat> = {
  CHERRY: { num: 2, den: 1 },
  LEMON: { num: 2, den: 1 },
  GRAPE: { num: 3, den: 1 },
  BELL: { num: 4, den: 1 },
  CLOVER: { num: 6, den: 1 },
  SEVEN: { num: 10, den: 1 },
  WILD: { num: 15, den: 1 },
}

export const DEFAULT_SCATTER_TIERS: ScatterTier[] = [
  { minCount: 5, awardMult: 30, freeSpins: 20 },
  { minCount: 4, awardMult: 8, freeSpins: 12 },
  { minCount: 3, awardMult: 2, freeSpins: 8 },
]

export const PAYLINES_3X3: Array<[number, number, number]> = [
  [0, 0, 0],
  [1, 1, 1],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
  [0, 1, 0],
  [2, 1, 2],
  [1, 0, 1],
  [1, 2, 1],
]

export const PAYLINES_3X5: Array<[number, number, number]> = [
  [0, 0, 0],
  [1, 1, 1],
  [2, 2, 2],
  [3, 3, 3],
  [4, 4, 4],
  [0, 1, 2],
  [2, 1, 0],
  [1, 2, 3],
  [3, 2, 1],
  [2, 3, 4],
  [4, 3, 2],
  [0, 0, 1],
  [1, 0, 0],
  [1, 1, 2],
  [2, 1, 1],
  [2, 2, 3],
  [3, 2, 2],
  [3, 3, 4],
  [4, 3, 3],
  [1, 0, 1],
  [3, 4, 3],
  [2, 1, 2],
  [2, 3, 2],
  [0, 2, 4],
  [4, 2, 0],
]
