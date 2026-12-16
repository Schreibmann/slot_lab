import { describe, expect, it } from 'vitest'
import {
  buildReferenceStrips,
  buildVisibleGrid,
  countScatter,
  defaultRuleBook,
  evaluateSpin,
  FREE_SPIN_STANDARD_MULTIPLIER,
  geo3x5,
  paylines3x5,
  playPaidRound,
  profile3x5Paylines,
  Rat,
  REFERENCE_STRIP_CHECKSUMS,
  scatterOutcomeWithRules,
  stakeContextFor,
  stripSHA256,
} from './index'

describe('reference strips', () => {
  it('match SHA-256 checksums from COMMON_MATHEMATICAL_RULES', async () => {
    const strips = buildReferenceStrips()
    for (let i = 0; i < 3; i++) {
      expect(strips[i]).toHaveLength(100)
      expect(await stripSHA256(strips[i])).toBe(REFERENCE_STRIP_CHECKSUMS[i])
    }
  })
})

describe('paylines3x5', () => {
  it('has 25 unique canonical lines', () => {
    const lines = paylines3x5()
    expect(lines).toHaveLength(25)
    const keys = new Set(lines.map((l) => l.join(',')))
    expect(keys.size).toBe(25)
  })
})

describe('evaluateSpin', () => {
  it('SpinPayout equals StandardTotal + ScatterAward', () => {
    const profile = profile3x5Paylines()
    const stake = stakeContextFor(profile)
    // Use unit scale for simpler arithmetic check
    stake.payoutScale = Rat.must(1, 1)
    const spin = evaluateSpin(profile.strips, [0, 0, 0], geo3x5(), stake, 'BASE')
    expect(spin.spinPayout.cmp(spin.standardTotal.add(spin.scatterAward))).toBe(0)
  })

  it('free spin multiplies standard only', () => {
    const profile = profile3x5Paylines()
    const stake = stakeContextFor(profile)
    stake.payoutScale = Rat.must(1, 1)
    let found = false
    for (let s0 = 0; s0 < 100 && !found; s0++) {
      for (let s1 = 0; s1 < 100 && !found; s1++) {
        for (let s2 = 0; s2 < 100 && !found; s2++) {
          const base = evaluateSpin(profile.strips, [s0, s1, s2], geo3x5(), stake, 'BASE')
          if (base.standardTotal.sign() <= 0) continue
          const fs = evaluateSpin(profile.strips, [s0, s1, s2], geo3x5(), stake, 'FREE_SPIN')
          const want = base.standardTotal.mul(Rat.must(FREE_SPIN_STANDARD_MULTIPLIER, 1))
          expect(fs.standardTotal.cmp(want)).toBe(0)
          expect(fs.scatterAward.cmp(base.scatterAward)).toBe(0)
          expect(fs.freeSpinsGrant).toBe(0)
          found = true
        }
      }
    }
    expect(found).toBe(true)
  })
})

describe('playPaidRound', () => {
  it('includes free spins without extra stake', () => {
    const profile = profile3x5Paylines()
    const stake = stakeContextFor(profile)
    stake.payoutScale = Rat.must(1, 1)
    let base: [number, number, number] | null = null
    let grant = 0
    for (let s0 = 0; s0 < 100 && !base; s0++) {
      for (let s1 = 0; s1 < 100 && !base; s1++) {
        for (let s2 = 0; s2 < 100 && !base; s2++) {
          const grid = buildVisibleGrid(profile.strips, [s0, s1, s2], geo3x5())
          const c = countScatter(grid)
          if (c >= 3) {
            const out = scatterOutcomeWithRules(
              c,
              Rat.must(25, 1),
              Rat.must(1, 1),
              true,
              defaultRuleBook(),
            )
            grant = out.freeSpins
            base = [s0, s1, s2]
          }
        }
      }
    }
    expect(base).not.toBeNull()
    if (!base) return
    const seq: [number, number, number][] = [base]
    for (let i = 1; i <= grant; i++) {
      seq.push([i % 100, (i * 3) % 100, (i * 7) % 100])
    }
    const round = playPaidRound(profile.strips, geo3x5(), stake, seq)
    expect(round.bonusSpins).toHaveLength(grant)
    expect(round.paidStake.cmp(Rat.must(25, 1))).toBe(0)
    let sum = round.base.spinPayout
    for (const b of round.bonusSpins) sum = sum.add(b.spinPayout)
    expect(round.totalPayout.cmp(sum)).toBe(0)
  })
})

describe('Rat.display', () => {
  it('formats fixed decimals', () => {
    expect(Rat.must(1, 4).display(4)).toBe('0.2500')
    expect(Rat.must(25, 1).display(4)).toBe('25.0000')
  })
})
