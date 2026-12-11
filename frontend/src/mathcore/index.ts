export { Rat, MathcoreError } from './rat'
export {
  SYMBOL_APPEND_ORDER,
  REFERENCE_WEIGHTS,
  defaultSymbolCatalog,
  type SymbolId,
  type SymbolMeta,
} from './symbol'
export { Mulberry32 } from './mulberry32'
export {
  buildReferenceStrips,
  stripSHA256,
  REFERENCE_STRIP_CHECKSUMS,
  type ReelStrips,
} from './strips'
export { geo3x5, buildVisibleGrid, type Geometry } from './geometry'
export { paylines3x5, evaluatePaylines, type StandardWin } from './paylines'
export { enumerateWays, evaluateAllWays } from './allways'
export { countScatter, scatterOutcomeWithRules } from './scatter'
export { PHASE_BASE, PHASE_FREE_SPIN } from './features'
export { evaluateSpin, type SpinResult, type StakeContext, type EvalMode } from './spin'
export { playPaidRound, type RoundResult } from './round'
export { drawReelStops, drawUniform } from './rng'
export {
  PAYOUT_SCALE_3X5,
  profile3x5Paylines,
  profile3x5AllWays,
  allOfflineProfiles,
  findProfile,
  defaultStake,
  stakeContextFor,
  stakeStep,
  minStake,
  type ModelProfile,
} from './profiles'
export { defaultRuleBook, FREE_SPIN_STANDARD_MULTIPLIER } from './rules'
