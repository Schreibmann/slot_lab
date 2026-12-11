import { evaluateAllWays } from './allways'
import { PHASE_BASE, PHASE_FREE_SPIN } from './features'
import { buildVisibleGrid, type Geometry } from './geometry'
import { evaluatePaylines, type StandardWin } from './paylines'
import { MathcoreError, Rat } from './rat'
import { allowsScatterRetrigger, freeSpinMult, type RuleBook } from './rules'
import { countScatter, scatterOutcomeWithRules } from './scatter'
import type { SymbolId } from './symbol'
import type { ReelStrips } from './strips'

export type EvalMode = 'PAYLINES' | 'ALL_WAYS'

export type StakeContext = {
  totalStake: Rat
  betPerLine: Rat
  payoutScale: Rat
  mode: EvalMode
  lines: readonly (readonly [number, number, number])[]
  rules: RuleBook
}

export type SpinResult = {
  stops: [number, number, number]
  grid: SymbolId[][]
  standardWins: StandardWin[]
  standardTotal: Rat
  scatterCount: number
  scatterAward: Rat
  freeSpinsGrant: number
  spinPayout: Rat
  phase: string
}

export function evaluateSpin(
  strips: ReelStrips,
  stops: readonly [number, number, number],
  geo: Geometry,
  stake: StakeContext,
  phase: string,
): SpinResult {
  const out: SpinResult = {
    stops: [stops[0], stops[1], stops[2]],
    grid: [],
    standardWins: [],
    standardTotal: Rat.zero(),
    scatterCount: 0,
    scatterAward: Rat.zero(),
    freeSpinsGrant: 0,
    spinPayout: Rat.zero(),
    phase,
  }
  if (phase !== PHASE_BASE && phase !== PHASE_FREE_SPIN) {
    throw new MathcoreError('mathcore: unsupported capability')
  }

  const grid = buildVisibleGrid(strips, stops, geo)
  out.grid = grid

  let wins: StandardWin[]
  let total: Rat
  if (stake.mode === 'PAYLINES') {
    const ev = evaluatePaylines(grid, stake.lines, stake.betPerLine, stake.payoutScale, stake.rules)
    wins = ev.wins
    total = ev.total
  } else if (stake.mode === 'ALL_WAYS') {
    const ev = evaluateAllWays(grid, stake.totalStake, stake.payoutScale, stake.rules)
    wins = ev.wins
    total = ev.total
  } else {
    throw new MathcoreError('mathcore: unsupported capability')
  }

  if (phase === PHASE_FREE_SPIN) {
    const mult = freeSpinMult(stake.rules)
    total = total.mul(mult)
    wins = wins.map((w) => ({ ...w, award: w.award.mul(mult) }))
  }
  out.standardWins = wins
  out.standardTotal = total

  let grantFS = phase === PHASE_BASE
  if (!grantFS && !allowsScatterRetrigger(stake.rules)) grantFS = false
  const count = countScatter(grid)
  const { award, freeSpins } = scatterOutcomeWithRules(
    count,
    stake.totalStake,
    stake.payoutScale,
    grantFS,
    stake.rules,
  )
  out.scatterCount = count
  out.scatterAward = award
  out.freeSpinsGrant = freeSpins
  out.spinPayout = total.add(award)
  return out
}
