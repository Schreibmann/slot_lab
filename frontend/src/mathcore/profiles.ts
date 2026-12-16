import { type Geometry, geo3x5 } from './geometry'
import { paylines3x5 } from './paylines'
import { Rat } from './rat'
import { defaultRuleBook, type RuleBook } from './rules'
import type { EvalMode, StakeContext } from './spin'
import { buildReferenceStrips, type ReelStrips } from './strips'

/** Calibrated payout scale for 3×5 reference models (target RTP 0.96). */
export const PAYOUT_SCALE_3X5 = Rat.must(26706518965135917n, 10000000000000000n)

export type ModelProfile = {
  id: string
  versionId: string
  label: string
  geometry: Geometry
  mode: EvalMode
  strips: ReelStrips
  lines: [number, number, number][]
  payoutScale: Rat
  rules: RuleBook
}

let cachedStrips: ReelStrips | null = null

function referenceStrips(): ReelStrips {
  if (!cachedStrips) cachedStrips = buildReferenceStrips()
  return cachedStrips
}

export function profile3x5Paylines(): ModelProfile {
  return {
    id: 'slot-lab-3x5-paylines-25-v1',
    versionId: 'ref-3x5-paylines-v1',
    label: 'Reference 3×5 Paylines 25',
    geometry: geo3x5(),
    mode: 'PAYLINES',
    strips: referenceStrips(),
    lines: paylines3x5(),
    payoutScale: PAYOUT_SCALE_3X5,
    rules: defaultRuleBook(),
  }
}

export function profile3x5AllWays(): ModelProfile {
  return {
    id: 'slot-lab-3x5-all-ways-125-v1',
    versionId: 'ref-3x5-allways-v1',
    label: 'Reference 3×5 All Ways 125',
    geometry: geo3x5(),
    mode: 'ALL_WAYS',
    strips: referenceStrips(),
    lines: [],
    payoutScale: PAYOUT_SCALE_3X5,
    rules: defaultRuleBook(),
  }
}

export function allOfflineProfiles(): ModelProfile[] {
  return [profile3x5Paylines(), profile3x5AllWays()]
}

export function findProfile(versionId: string): ModelProfile | null {
  return allOfflineProfiles().find((p) => p.versionId === versionId) ?? null
}

export function defaultStake(profile: ModelProfile): Rat {
  if (profile.mode === 'PAYLINES') return Rat.must(profile.lines.length, 1)
  const rows = profile.geometry.visibleRows
  return Rat.must(rows * rows, 1)
}

export function stakeContextFor(
  profile: ModelProfile,
  totalStake = defaultStake(profile),
): StakeContext {
  const betPerLine =
    profile.mode === 'PAYLINES' && profile.lines.length > 0
      ? totalStake.quo(Rat.must(profile.lines.length, 1))
      : Rat.zero()
  return {
    totalStake,
    betPerLine,
    payoutScale: profile.payoutScale,
    mode: profile.mode,
    lines: profile.lines,
    rules: profile.rules,
  }
}

/** Total-stake step for ± buttons (one credit per line, or 1 VC for all-ways). */
export function stakeStep(profile: ModelProfile): Rat {
  if (profile.mode === 'PAYLINES') return Rat.must(Math.max(1, profile.lines.length), 1)
  return Rat.must(1, 1)
}

export function minStake(profile: ModelProfile): Rat {
  return stakeStep(profile)
}
