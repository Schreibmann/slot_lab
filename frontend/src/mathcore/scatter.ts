import { Rat } from './rat'
import { scatterAwardOf, type RuleBook } from './rules'
import { SYMBOL_SCATTER, type SymbolId } from './symbol'

export function countScatter(grid: SymbolId[][]): number {
  let n = 0
  for (const col of grid) {
    for (const sym of col) {
      if (sym === SYMBOL_SCATTER) n++
    }
  }
  return n
}

export function scatterOutcomeWithRules(
  count: number,
  totalStake: Rat,
  payoutScale: Rat,
  grantFreeSpins: boolean,
  rules: RuleBook,
): { award: Rat; freeSpins: number } {
  const { mult, freeSpins: fs } = scatterAwardOf(rules, count)
  const freeSpins = grantFreeSpins ? fs : 0
  if (mult === 0) return { award: Rat.zero(), freeSpins }
  const award = totalStake.mul(Rat.must(mult, 1)).mul(payoutScale)
  return { award, freeSpins }
}
