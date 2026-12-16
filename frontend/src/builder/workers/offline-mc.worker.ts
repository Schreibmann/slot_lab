import { Mulberry32 } from '../../mathcore/mulberry32'
import { stakeContextFor } from '../../mathcore/profiles'
import { playPaidRound } from '../../mathcore/round'
import { profileFromDefinition } from '../infrastructure/profile-from-definition'

export type OfflineMcRequest = {
  definition: Record<string, unknown>
  seed: number
  rounds: number
}

export type OfflineMcResponse =
  { ok: true; meanReturn: number; rounds: number; seed: number } | { ok: false; error: string }

function seededStops(rng: Mulberry32): [number, number, number] {
  return [rng.nextInt(100), rng.nextInt(100), rng.nextInt(100)]
}

function reply(message: OfflineMcResponse): void {
  postMessage(message, { targetOrigin: '*' })
}

addEventListener('message', (event: MessageEvent<OfflineMcRequest>) => {
  const { definition, seed, rounds } = event.data
  const profile = profileFromDefinition('mc', 'mc', definition)
  if (!profile) {
    const response: OfflineMcResponse = {
      ok: false,
      error: 'Офлайн Monte Carlo доступен только для 3 reels × 5 rows.',
    }
    reply(response)
    return
  }
  const rng = new Mulberry32(seed)
  const stake = stakeContextFor(profile)
  let totalReturn = 0
  const n = Math.max(1, Math.min(rounds, 20_000))
  const paid = Number(stake.totalStake.num) / Number(stake.totalStake.den)
  for (let i = 0; i < n; i++) {
    const first = seededStops(rng)
    const probe = playPaidRound(profile.strips, profile.geometry, stake, [first])
    const seq: [number, number, number][] = [first]
    for (let k = 0; k < probe.base.freeSpinsGrant; k++) seq.push(seededStops(rng))
    const round = playPaidRound(profile.strips, profile.geometry, stake, seq)
    const payout = Number(round.totalPayout.num) / Number(round.totalPayout.den)
    totalReturn += paid === 0 ? 0 : payout / paid
  }
  const response: OfflineMcResponse = { ok: true, meanReturn: totalReturn / n, rounds: n, seed }
  reply(response)
})
