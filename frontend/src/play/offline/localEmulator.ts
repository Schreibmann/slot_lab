import { localDraftStore } from '../../builder/infrastructure/local-draft-store'
import { profileFromDefinition } from '../../builder/infrastructure/profile-from-definition'
import {
  allOfflineProfiles,
  defaultStake,
  defaultSymbolCatalog,
  drawReelStops,
  evaluateSpin,
  findProfile,
  type ModelProfile,
  minStake,
  playPaidRound,
  Rat,
  type RoundResult,
  type SpinResult,
  stakeContextFor,
  stakeStep,
} from '../../mathcore'
import type {
  CatalogItem,
  LedgerItem,
  Presentation,
  RoundData,
  SessionInfo,
  SpinData,
  WinInfo,
} from '../presentation'

const INITIAL_BALANCE = 10000

type SessionState = {
  profile: ModelProfile
  session: SessionInfo
  balanceExact: Rat
  stakeExact: Rat
  rounds: RoundData[]
  ledger: LedgerItem[]
  biggestWinExact: Rat
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function spinToData(sp: SpinResult): SpinData {
  const wins: WinInfo[] = sp.standardWins.map((w) => ({
    lineIndex: w.lineIndex,
    rows: w.rows,
    symbol: w.symbol,
    award: w.award.toDisplayNumber(4),
  }))
  return {
    stops: sp.stops,
    grid: sp.grid.map((col) => col.slice()),
    scatterCount: sp.scatterCount,
    standardWinCount: sp.standardWins.length,
    spinPayout: sp.spinPayout.toDisplayNumber(4),
    phase: sp.phase,
    freeSpinsGrant: sp.freeSpinsGrant,
    wins,
    scatterAward: sp.scatterAward.toDisplayNumber(4),
  }
}

function roundToData(
  id: string,
  roundIndex: number,
  round: RoundResult,
  balanceAfter: number,
): RoundData {
  return {
    id,
    roundIndex,
    paidStake: round.paidStake.toDisplayNumber(4),
    totalPayout: round.totalPayout.toDisplayNumber(4),
    netResult: round.netResult.toDisplayNumber(4),
    balanceAfter,
    base: spinToData(round.base),
    bonus: round.bonusSpins.map(spinToData),
  }
}

export function offlineCatalog(): CatalogItem[] {
  const builtin = allOfflineProfiles().map((p) => ({
    id: p.versionId,
    label: `${p.label} (офлайн)`,
    mode: p.mode,
    geometry: `${p.geometry.reelCount}×${p.geometry.visibleRows}`,
    source: 'published' as const,
  }))
  const local = localDraftStore.listPublishedVersions().map((v) => ({
    id: v.id,
    label: `${v.label} (локальная demo-публикация)`,
    mode: typeof v.definition.mode === 'string' ? v.definition.mode : 'PAYLINES',
    geometry: geometryLabel(v.definition),
    source: 'published' as const,
  }))
  const previews = localDraftStore.listLocalPreviews().map((s) => ({
    id: s.id,
    label: `Preview · ${s.contentHash.slice(0, 8)} (локальный черновик)`,
    mode: typeof s.definition.mode === 'string' ? s.definition.mode : 'PAYLINES',
    geometry: geometryLabel(s.definition),
    source: 'preview' as const,
  }))
  return [...builtin, ...local, ...previews]
}

function geometryLabel(definition: unknown): string {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) return '3×5'
  if (
    !('geometry' in definition) ||
    !definition.geometry ||
    typeof definition.geometry !== 'object' ||
    Array.isArray(definition.geometry)
  ) {
    return '3×5'
  }
  const rows = 'visible_rows' in definition.geometry ? definition.geometry.visible_rows : 5
  return rows === 3 ? '3 reels × 3 rows' : '3 reels × 5 rows'
}

function resolveOfflineProfile(versionId: string): ModelProfile | null {
  const builtin = findProfile(versionId)
  if (builtin) return builtin
  const local = localDraftStore.getVersion(versionId)
  if (!local?.published) return null
  return profileFromDefinition(
    local.id,
    `${local.label} · hash ${local.contentHash.slice(0, 8)}`,
    local.definition,
  )
}

export const OFFLINE_3X3_UNAVAILABLE =
  'Офлайн-превью 3 reels × 3 rows недоступно: TS-зеркало поддерживает только 3 reels × 5 rows.'

/** In-memory emulator backed by the TypeScript 3×5 mathcore. */
export class LocalEmulator {
  private sessions = new Map<string, SessionState>()

  createSession(versionId: string): {
    session: SessionInfo
    presentation: Presentation
    ledger: LedgerItem[]
  } {
    const local = localDraftStore.getVersion(versionId)
    if (
      local?.published &&
      profileFromDefinition(local.id, local.label, local.definition) === null
    ) {
      throw new Error(OFFLINE_3X3_UNAVAILABLE)
    }
    const profile = resolveOfflineProfile(versionId)
    if (!profile) throw new Error('Модель не найдена в офлайн-каталоге.')

    return this.createSessionFromProfile(profile, 'OFFLINE')
  }

  presentation(sessionId: string): Presentation {
    return this.presentationOf(this.require(sessionId))
  }

  private presentationOf(st: SessionState): Presentation {
    const p = st.profile
    return {
      sessionId: st.session.id,
      reelCount: p.geometry.reelCount,
      visibleRows: p.geometry.visibleRows,
      mode: p.mode,
      lines: p.lines.map((l) => [l[0], l[1], l[2]]),
      strips: [p.strips[0].slice(), p.strips[1].slice(), p.strips[2].slice()],
      symbols: defaultSymbolCatalog().map((s) => ({ id: s.id, label: s.label, role: s.role })),
      stakePerSpin: st.stakeExact.toDisplayNumber(4),
    }
  }

  spin(sessionId: string): { round: RoundData; session: SessionInfo } {
    const st = this.require(sessionId)
    if (st.balanceExact.cmp(st.stakeExact) < 0) {
      throw new Error('insufficient balance')
    }

    const stake = stakeContextFor(st.profile, st.stakeExact)
    const baseStops = drawReelStops(100)
    const baseSpin = evaluateSpin(st.profile.strips, baseStops, st.profile.geometry, stake, 'BASE')
    const stopsSeq: [number, number, number][] = [baseStops]
    for (let i = 0; i < baseSpin.freeSpinsGrant; i++) {
      stopsSeq.push(drawReelStops(100))
    }
    const round = playPaidRound(st.profile.strips, st.profile.geometry, stake, stopsSeq)

    st.balanceExact = st.balanceExact.sub(st.stakeExact).add(round.totalPayout)
    st.session.roundCount += 1
    st.session.balance = st.balanceExact.toDisplayNumber(4)
    st.session.stakePerSpin = st.stakeExact.toDisplayNumber(4)

    const roundId = newId('rnd')
    const view = roundToData(roundId, st.session.roundCount, round, st.session.balance)

    if (round.totalPayout.cmp(st.biggestWinExact) > 0) {
      st.biggestWinExact = round.totalPayout
      st.session.biggestWin = round.totalPayout.toDisplayNumber(4)
      st.session.biggestWinRoundId = roundId
    }

    st.rounds.unshift(view)
    st.ledger.push({
      id: newId('led'),
      type: 'STAKE',
      amount: -st.stakeExact.toDisplayNumber(4),
      roundId,
      createdAt: new Date().toISOString(),
    })
    if (round.totalPayout.sign() > 0) {
      st.ledger.push({
        id: newId('led'),
        type: 'PAYOUT',
        amount: round.totalPayout.toDisplayNumber(4),
        roundId,
        createdAt: new Date().toISOString(),
      })
    }

    return { round: view, session: { ...st.session } }
  }

  rounds(sessionId: string): RoundData[] {
    return this.require(sessionId).rounds.slice()
  }

  ledger(sessionId: string): LedgerItem[] {
    return this.require(sessionId).ledger.slice()
  }

  /** Raise or lower total stake by one credit step. */
  adjustStake(sessionId: string, direction: 1 | -1): SessionInfo {
    const st = this.require(sessionId)
    const step = stakeStep(st.profile)
    const min = minStake(st.profile)
    const max = Rat.must(10_000, 1)
    const next = direction > 0 ? st.stakeExact.add(step) : st.stakeExact.sub(step)
    if (next.cmp(min) < 0 || next.cmp(max) > 0) {
      return { ...st.session }
    }
    st.stakeExact = next
    st.session.stakePerSpin = next.toDisplayNumber(4)
    st.session.stakeStep = step.toDisplayNumber(4)
    st.session.minStake = min.toDisplayNumber(4)
    return { ...st.session }
  }

  canAdjustStake(sessionId: string): { up: boolean; down: boolean } {
    const st = this.require(sessionId)
    const step = stakeStep(st.profile)
    const min = minStake(st.profile)
    const max = Rat.must(10_000, 1)
    return {
      up: st.stakeExact.add(step).cmp(max) <= 0,
      down: st.stakeExact.sub(step).cmp(min) >= 0,
    }
  }

  createPreviewSession(snapshotId: string): {
    session: SessionInfo
    presentation: Presentation
    ledger: LedgerItem[]
  } {
    const snap = localDraftStore.getSnapshot(snapshotId)
    if (!snap) throw new Error('Локальный preview-снимок не найден.')
    const profile = profileFromDefinition(
      snapshotId,
      `Preview ${snap.contentHash.slice(0, 8)}`,
      snap.definition,
    )
    if (!profile) throw new Error(OFFLINE_3X3_UNAVAILABLE)
    return this.createSessionFromProfile(profile, 'PREVIEW')
  }

  private createSessionFromProfile(profile: ModelProfile, kind: string) {
    const stakeExact = defaultStake(profile)
    const balanceExact = Rat.must(INITIAL_BALANCE, 1)
    const sessionId = newId('offline')
    const grantEntry: LedgerItem = {
      id: newId('led'),
      type: 'GRANT',
      amount: balanceExact.toDisplayNumber(4),
      roundId: '',
      createdAt: new Date().toISOString(),
    }
    const session: SessionInfo = {
      id: sessionId,
      kind,
      balance: balanceExact.toDisplayNumber(4),
      stakePerSpin: stakeExact.toDisplayNumber(4),
      stakeStep: stakeStep(profile).toDisplayNumber(4),
      minStake: minStake(profile).toDisplayNumber(4),
      roundCount: 0,
      biggestWin: 0,
      biggestWinRoundId: '',
      mode: profile.mode,
      geometry: `${profile.geometry.reelCount}x${profile.geometry.visibleRows}`,
    }
    const st: SessionState = {
      profile,
      session,
      balanceExact,
      stakeExact,
      rounds: [],
      ledger: [grantEntry],
      biggestWinExact: Rat.zero(),
    }
    this.sessions.set(sessionId, st)
    return {
      session: { ...session },
      presentation: this.presentationOf(st),
      ledger: st.ledger.slice(),
    }
  }

  private require(sessionId: string): SessionState {
    const st = this.sessions.get(sessionId)
    if (!st) throw new Error('not found')
    return st
  }
}
