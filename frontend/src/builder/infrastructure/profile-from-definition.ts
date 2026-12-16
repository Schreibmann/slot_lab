import { geo3x5 } from '../../mathcore/geometry'
import type { ModelProfile } from '../../mathcore/profiles'
import { Rat } from '../../mathcore/rat'
import { defaultRuleBook, type RuleBook } from '../../mathcore/rules'
import type { EvalMode } from '../../mathcore/spin'
import type { ReelStrips } from '../../mathcore/strips'
import type { SymbolId } from '../../mathcore/symbol'
import { isRecord } from '../graph/graph-schema'

function asSymbol(value: unknown): SymbolId | null {
  if (
    value === 'CHERRY' ||
    value === 'LEMON' ||
    value === 'GRAPE' ||
    value === 'BELL' ||
    value === 'CLOVER' ||
    value === 'SEVEN' ||
    value === 'WILD' ||
    value === 'SCATTER'
  ) {
    return value
  }
  return null
}

function parseStrips(value: unknown): ReelStrips | null {
  if (!Array.isArray(value) || value.length !== 3) return null
  const out: SymbolId[][] = []
  for (const strip of value) {
    if (!Array.isArray(strip) || strip.length !== 100) return null
    const parsed: SymbolId[] = []
    for (const item of strip) {
      const sym = asSymbol(item)
      if (!sym) return null
      parsed.push(sym)
    }
    out.push(parsed)
  }
  if (!out[0] || !out[1] || !out[2]) return null
  return [out[0], out[1], out[2]]
}

function parseLines(value: unknown): [number, number, number][] {
  if (!Array.isArray(value)) return []
  const lines: [number, number, number][] = []
  for (const line of value) {
    if (Array.isArray(line) && line.length === 3 && line.every((n) => typeof n === 'number')) {
      lines.push([line[0], line[1], line[2]])
    }
  }
  return lines
}

function parseScale(value: unknown): Rat | null {
  if (
    !isRecord(value) ||
    typeof value.num !== 'number' ||
    typeof value.den !== 'number' ||
    value.den === 0
  )
    return null
  return Rat.must(BigInt(Math.trunc(value.num)), BigInt(Math.trunc(value.den)))
}

function ruleBookFromDefinition(def: Record<string, unknown>): RuleBook {
  const book = defaultRuleBook()
  if (isRecord(def.paytable)) {
    for (const [id, rat] of Object.entries(def.paytable)) {
      const sym = asSymbol(id)
      const parsed = parseScale(rat)
      if (sym && parsed) book.multipliers.set(sym, parsed)
    }
  }
  if (isRecord(def.features) && Array.isArray(def.features.scatter_tiers)) {
    const tiers = def.features.scatter_tiers
      .map((tier) => {
        if (!isRecord(tier)) return null
        if (
          typeof tier.min_count !== 'number' ||
          typeof tier.award_mult !== 'number' ||
          typeof tier.free_spins !== 'number'
        ) {
          return null
        }
        return { minCount: tier.min_count, awardMult: tier.award_mult, freeSpins: tier.free_spins }
      })
      .filter((t): t is { minCount: number; awardMult: number; freeSpins: number } => t !== null)
    if (tiers.length > 0) book.features.scatterTiers = tiers
    if (typeof def.features.free_spin_standard_mult === 'number') {
      book.features.freeSpinStandardMult = def.features.free_spin_standard_mult
    }
    book.features.allowScatterRetrigger = Boolean(def.features.allow_scatter_retrigger)
  }
  return book
}

export function profileFromDefinition(
  versionId: string,
  label: string,
  definition: unknown,
): ModelProfile | null {
  if (!isRecord(definition)) return null
  const geometry = isRecord(definition.geometry) ? definition.geometry : {}
  if (geometry.reel_count !== 3 || geometry.visible_rows !== 5) return null
  const strips = parseStrips(definition.strips)
  const scale = parseScale(definition.payout_scale)
  if (!strips || !scale) return null
  const mode: EvalMode = definition.mode === 'ALL_WAYS' ? 'ALL_WAYS' : 'PAYLINES'
  return {
    id: typeof definition.profile_id === 'string' ? definition.profile_id : versionId,
    versionId,
    label,
    geometry: geo3x5(),
    mode,
    strips,
    lines: mode === 'PAYLINES' ? parseLines(definition.lines) : [],
    payoutScale: scale,
    rules: ruleBookFromDefinition(definition),
  }
}
