import { Rat } from './rat'
import {
  SYMBOL_BELL,
  SYMBOL_CHERRY,
  SYMBOL_CLOVER,
  SYMBOL_GRAPE,
  SYMBOL_LEMON,
  SYMBOL_SEVEN,
  SYMBOL_WILD,
  type SymbolId,
} from './symbol'

export const FREE_SPIN_STANDARD_MULTIPLIER = 2

export type ScatterTier = {
  minCount: number
  awardMult: number
  freeSpins: number
}

export type FeatureRules = {
  scatterTiers: ScatterTier[]
  freeSpinStandardMult: number
  allowScatterRetrigger: boolean
}

export type RuleBook = {
  multipliers: Map<SymbolId, Rat>
  features: FeatureRules
}

export function defaultPaytableMultipliers(): Map<SymbolId, Rat> {
  return new Map<SymbolId, Rat>([
    [SYMBOL_CHERRY, Rat.must(2, 1)],
    [SYMBOL_LEMON, Rat.must(2, 1)],
    [SYMBOL_GRAPE, Rat.must(3, 1)],
    [SYMBOL_BELL, Rat.must(4, 1)],
    [SYMBOL_CLOVER, Rat.must(6, 1)],
    [SYMBOL_SEVEN, Rat.must(10, 1)],
    [SYMBOL_WILD, Rat.must(15, 1)],
  ])
}

export function defaultFeatureRules(): FeatureRules {
  return {
    scatterTiers: [
      { minCount: 5, awardMult: 30, freeSpins: 20 },
      { minCount: 4, awardMult: 8, freeSpins: 12 },
      { minCount: 3, awardMult: 2, freeSpins: 8 },
    ],
    freeSpinStandardMult: FREE_SPIN_STANDARD_MULTIPLIER,
    allowScatterRetrigger: false,
  }
}

export function defaultRuleBook(): RuleBook {
  return {
    multipliers: defaultPaytableMultipliers(),
    features: defaultFeatureRules(),
  }
}

function resolved(r: RuleBook): RuleBook {
  const multipliers = r.multipliers.size === 0 ? defaultPaytableMultipliers() : r.multipliers
  const features =
    r.features.scatterTiers.length === 0
      ? defaultFeatureRules()
      : {
          ...r.features,
          freeSpinStandardMult:
            r.features.freeSpinStandardMult > 0
              ? r.features.freeSpinStandardMult
              : FREE_SPIN_STANDARD_MULTIPLIER,
        }
  return { multipliers, features }
}

export function multiplierOf(rules: RuleBook, sym: SymbolId): Rat {
  const rb = resolved(rules)
  return rb.multipliers.get(sym) ?? Rat.zero()
}

export function scatterAwardOf(
  rules: RuleBook,
  count: number,
): { mult: number; freeSpins: number } {
  const rb = resolved(rules)
  let chosen: ScatterTier | null = null
  for (const t of rb.features.scatterTiers) {
    if (count >= t.minCount) {
      if (!chosen || t.minCount > chosen.minCount) chosen = t
    }
  }
  if (!chosen) return { mult: 0, freeSpins: 0 }
  return { mult: chosen.awardMult, freeSpins: chosen.freeSpins }
}

export function freeSpinMult(rules: RuleBook): Rat {
  const rb = resolved(rules)
  return Rat.must(rb.features.freeSpinStandardMult, 1)
}

export function allowsScatterRetrigger(rules: RuleBook): boolean {
  return resolved(rules).features.allowScatterRetrigger
}
