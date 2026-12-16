import { bestStandardAward } from './match'
import { MathcoreError, Rat } from './rat'
import type { RuleBook } from './rules'
import type { SymbolId } from './symbol'

export type RowTriple = readonly [number, number, number]

export type StandardWin = {
  lineIndex: number
  rows: [number, number, number]
  symbol: SymbolId
  multiplier: Rat
  award: Rat
}

const CANONICAL_PAYLINES_3X5: readonly RowTriple[] = [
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

export function paylines3x5(): [number, number, number][] {
  return CANONICAL_PAYLINES_3X5.map((l) => [l[0], l[1], l[2]])
}

export function paylineGridRows(grid: SymbolId[][]): number {
  if (grid.length !== 3) throw new MathcoreError('mathcore: invalid geometry')
  const rows = grid[0].length
  if (rows === 0) throw new MathcoreError('mathcore: invalid geometry')
  for (let r = 1; r < 3; r++) {
    if (grid[r].length !== rows) throw new MathcoreError('mathcore: invalid geometry')
  }
  return rows
}

export function evaluatePaylines(
  grid: SymbolId[][],
  lines: readonly RowTriple[],
  betPerLine: Rat,
  payoutScale: Rat,
  rules: RuleBook,
): { wins: StandardWin[]; total: Rat } {
  const rows = paylineGridRows(grid)
  const wins: StandardWin[] = []
  let total = Rat.zero()
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    for (const row of line) {
      if (row < 0 || row >= rows) throw new MathcoreError('mathcore: invalid geometry')
    }
    const cells: [SymbolId, SymbolId, SymbolId] = [
      grid[0][line[0]],
      grid[1][line[1]],
      grid[2][line[2]],
    ]
    const best = bestStandardAward(cells, rules)
    if (!best) continue
    const award = best.mult.mul(betPerLine).mul(payoutScale)
    wins.push({
      lineIndex: i,
      rows: [line[0], line[1], line[2]],
      symbol: best.symbol,
      multiplier: best.mult,
      award,
    })
    total = total.add(award)
  }
  return { wins, total }
}
