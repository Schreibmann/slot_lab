export const PHASE_BASE = 'BASE'
export const PHASE_FREE_SPIN = 'FREE_SPIN'

export type FeatureState = {
  remaining: number
  phase: string
}

export function initialFeatureState(): FeatureState {
  return { remaining: 0, phase: PHASE_BASE }
}

export function advanceAfterBase(_state: FeatureState, freeSpinsGranted: number): FeatureState {
  if (freeSpinsGranted <= 0) return initialFeatureState()
  return { remaining: freeSpinsGranted, phase: PHASE_FREE_SPIN }
}

export function advanceAfterFreeSpin(state: FeatureState): FeatureState {
  if (state.phase !== PHASE_FREE_SPIN || state.remaining <= 0) return initialFeatureState()
  const remaining = state.remaining - 1
  if (remaining <= 0) return initialFeatureState()
  return { remaining, phase: PHASE_FREE_SPIN }
}
