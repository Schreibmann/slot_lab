import { bestStandardAward } from './match'
import { paylineGridRows, type StandardWin } from './paylines'
import { Rat } from './rat'
import type { RuleBook } from './rules'
import type { SymbolId } from './symbol'

export function enumerateWays(rows: number): [number, number, number][] {
  if (rows <= 0) return []
  const out: [number, number, number][] = []
  for (let r0 = 0; r0 < rows; r0++) {
    for (let r1 = 0; r1 < rows; r1++) {
      for (let r2 = 0; r2 < rows; r2++) {
        out.push([r0, r1, r2])
      }
    }
  }
  return out
}

export function evaluateAllWays(
  grid: SymbolId[][],
  totalStake: Rat,
  payoutScale: Rat,
  rules: RuleBook,
): { wins: StandardWin[]; total: Rat } {
  const rows = paylineGridRows(grid)
  const wayCount = rows * rows * rows
  const betPerWay = totalStake.quo(Rat.must(wayCount, 1))
  const ways = enumerateWays(rows)
  const wins: StandardWin[] = []
  let total = Rat.zero()
  for (let i = 0; i < ways.length; i++) {
    const way = ways[i]
    const cells: [SymbolId, SymbolId, SymbolId] = [
      grid[0][way[0]],
      grid[1][way[1]],
      grid[2][way[2]],
    ]
    const best = bestStandardAward(cells, rules)
    if (!best) continue
    const award = best.mult.mul(betPerWay).mul(payoutScale)
    wins.push({
      lineIndex: i,
      rows: [way[0], way[1], way[2]],
      symbol: best.symbol,
      multiplier: best.mult,
      award,
    })
    total = total.add(award)
  }
  return { wins, total }
}
