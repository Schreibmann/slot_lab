import { Rat } from './rat'
import { multiplierOf, type RuleBook } from './rules'
import {
  SYMBOL_BELL,
  SYMBOL_CHERRY,
  SYMBOL_CLOVER,
  SYMBOL_GRAPE,
  SYMBOL_LEMON,
  SYMBOL_SCATTER,
  SYMBOL_SEVEN,
  SYMBOL_WILD,
  type SymbolId,
} from './symbol'

const REGULAR: readonly SymbolId[] = [
  SYMBOL_CHERRY,
  SYMBOL_LEMON,
  SYMBOL_GRAPE,
  SYMBOL_BELL,
  SYMBOL_CLOVER,
  SYMBOL_SEVEN,
]

function lineMatchesSymbol(cells: readonly [SymbolId, SymbolId, SymbolId], sym: SymbolId): boolean {
  for (const c of cells) {
    if (c === SYMBOL_SCATTER) return false
    if (c !== sym && c !== SYMBOL_WILD) return false
  }
  return true
}

export function bestStandardAward(
  cells: readonly [SymbolId, SymbolId, SymbolId],
  rules: RuleBook,
): { symbol: SymbolId; mult: Rat } | null {
  if (cells[0] === SYMBOL_WILD && cells[1] === SYMBOL_WILD && cells[2] === SYMBOL_WILD) {
    return { symbol: SYMBOL_WILD, mult: multiplierOf(rules, SYMBOL_WILD) }
  }
  let bestSym: SymbolId | null = null
  let bestMult = Rat.zero()
  for (const sym of REGULAR) {
    if (!lineMatchesSymbol(cells, sym)) continue
    const mult = multiplierOf(rules, sym)
    if (bestSym === null || mult.cmp(bestMult) > 0) {
      bestSym = sym
      bestMult = mult
    }
  }
  if (bestSym === null) return null
  return { symbol: bestSym, mult: bestMult }
}
