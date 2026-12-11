import { PHASE_BASE, PHASE_FREE_SPIN } from './features'
import type { Geometry } from './geometry'
import { MathcoreError, Rat } from './rat'
import { evaluateSpin, type SpinResult, type StakeContext } from './spin'
import type { ReelStrips } from './strips'

export type RoundResult = {
  paidStake: Rat
  base: SpinResult
  bonusSpins: SpinResult[]
  totalPayout: Rat
  netResult: Rat
}

export function playPaidRound(
  strips: ReelStrips,
  geo: Geometry,
  stake: StakeContext,
  stopsSeq: readonly (readonly [number, number, number])[],
): RoundResult {
  if (stopsSeq.length < 1) throw new MathcoreError('mathcore: invariant violation')

  const base = evaluateSpin(strips, stopsSeq[0], geo, stake, PHASE_BASE)
  const wantLen = 1 + base.freeSpinsGrant
  if (stopsSeq.length !== wantLen) throw new MathcoreError('mathcore: invariant violation')

  const bonus: SpinResult[] = []
  let total = base.spinPayout
  for (let i = 1; i < stopsSeq.length; i++) {
    const spin = evaluateSpin(strips, stopsSeq[i], geo, stake, PHASE_FREE_SPIN)
    bonus.push(spin)
    total = total.add(spin.spinPayout)
  }

  return {
    paidStake: stake.totalStake,
    base,
    bonusSpins: bonus,
    totalPayout: total,
    netResult: total.add(stake.totalStake.mul(Rat.must(-1, 1))),
  }
}
