export type SymbolRole = 'REGULAR' | 'WILD' | 'SCATTER'

export type SymbolInfo = {
  id: string
  label: string
  role: SymbolRole
}

export type Presentation = {
  sessionId: string
  reelCount: number
  visibleRows: number
  mode: 'PAYLINES' | 'ALL_WAYS'
  lines: Array<[number, number, number]>
  strips: string[][]
  symbols: SymbolInfo[]
  stakePerSpin: number
}

export type WinInfo = {
  lineIndex: number
  rows: [number, number, number]
  symbol: string
  award: number
}

export type SpinData = {
  stops: [number, number, number]
  grid: string[][]
  scatterCount: number
  standardWinCount: number
  spinPayout: number
  phase: string
  freeSpinsGrant: number
  wins: WinInfo[]
  scatterAward: number
}

export type RoundData = {
  id: string
  roundIndex: number
  paidStake: number
  totalPayout: number
  netResult: number
  balanceAfter: number
  base: SpinData
  bonus: SpinData[]
}

export type SessionInfo = {
  id: string
  kind: string
  balance: number
  stakePerSpin: number
  stakeStep: number
  minStake: number
  roundCount: number
  biggestWin: number
  biggestWinRoundId: string
  mode: string
  geometry: string
}

export type LedgerItem = {
  id: string
  type: string
  amount: number
  roundId: string
  createdAt: string
}

export type CatalogItem = {
  id: string
  label: string
  mode: string
  geometry: string
  source: 'published' | 'preview'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads a property of an untyped JSON object (undefined when absent). */
export function field(data: unknown, key: string): unknown {
  return isRecord(data) ? data[key] : undefined
}

function str(obj: Record<string, unknown>, key: string, fallback = ''): string {
  const v = obj[key]
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  return fallback
}

export function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const n = Number(value.trim())
    if (Number.isFinite(n)) return n
  }
  return fallback
}

function triple(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 3) return null
  const a = value[0]
  const b = value[1]
  const c = value[2]
  if (typeof a !== 'number' || typeof b !== 'number' || typeof c !== 'number') return null
  return [a, b, c]
}

function parseRole(value: unknown): SymbolRole {
  if (value === 'WILD' || value === 'SCATTER' || value === 'REGULAR') return value
  return 'REGULAR'
}

function stringMatrix(value: unknown): string[][] {
  if (!Array.isArray(value)) return []
  const out: string[][] = []
  for (const col of value) {
    if (!Array.isArray(col)) {
      out.push([])
      continue
    }
    out.push(col.filter((x): x is string => typeof x === 'string'))
  }
  return out
}

export function parsePresentation(data: unknown): Presentation {
  if (!isRecord(data)) throw new Error('invalid presentation')
  const geo = isRecord(data.geometry) ? data.geometry : {}
  const lines: Array<[number, number, number]> = []
  if (Array.isArray(data.lines)) {
    for (const l of data.lines) {
      const t = triple(l)
      if (t) lines.push(t)
    }
  }
  const symbols: SymbolInfo[] = []
  if (Array.isArray(data.symbols)) {
    for (const s of data.symbols) {
      if (!isRecord(s) || typeof s.id !== 'string') continue
      symbols.push({ id: s.id, label: str(s, 'label', s.id), role: parseRole(s.role) })
    }
  }
  return {
    sessionId: str(data, 'session_id'),
    reelCount: num(geo.reel_count, 3),
    visibleRows: num(geo.visible_rows, 3),
    mode: data.mode === 'ALL_WAYS' ? 'ALL_WAYS' : 'PAYLINES',
    lines,
    strips: stringMatrix(data.strips),
    symbols,
    stakePerSpin: num(data.stake_per_spin),
  }
}

export function parseSpin(data: unknown): SpinData {
  const s = isRecord(data) ? data : {}
  const wins: WinInfo[] = []
  if (Array.isArray(s.wins)) {
    for (const w of s.wins) {
      if (!isRecord(w)) continue
      const rows = triple(w.rows)
      if (!rows) continue
      wins.push({
        lineIndex: num(w.line_index),
        rows,
        symbol: str(w, 'symbol'),
        award: num(w.award),
      })
    }
  }
  return {
    stops: triple(s.stops) ?? [0, 0, 0],
    grid: stringMatrix(s.grid),
    scatterCount: num(s.scatter_count),
    standardWinCount: num(s.standard_win_count),
    spinPayout: num(s.spin_payout),
    phase: str(s, 'phase', 'BASE'),
    freeSpinsGrant: num(s.free_spins_grant),
    wins,
    scatterAward: num(s.scatter_award),
  }
}

export function parseRound(data: unknown): RoundData {
  if (!isRecord(data)) throw new Error('invalid round')
  return {
    id: str(data, 'id'),
    roundIndex: num(data.round_index),
    paidStake: num(data.paid_stake),
    totalPayout: num(data.total_payout),
    netResult: num(data.net_result),
    balanceAfter: num(data.balance_after),
    base: parseSpin(data.base),
    bonus: Array.isArray(data.bonus) ? data.bonus.map(parseSpin) : [],
  }
}

export function parseSession(data: unknown): SessionInfo {
  if (!isRecord(data)) throw new Error('invalid session')
  const mode = str(data, 'mode')
  const stakePerSpin = num(data.stake_per_spin)
  const fallbackStep = mode === 'ALL_WAYS' ? 1 : Math.max(1, stakePerSpin)
  return {
    id: str(data, 'id'),
    kind: str(data, 'kind', 'STANDARD'),
    balance: num(data.balance),
    stakePerSpin,
    stakeStep: num(data.stake_step, fallbackStep),
    minStake: num(data.min_stake, mode === 'ALL_WAYS' ? 1 : fallbackStep),
    roundCount: num(data.round_count),
    biggestWin: num(data.biggest_win),
    biggestWinRoundId: str(data, 'biggest_win_round_id'),
    mode,
    geometry: str(data, 'geometry'),
  }
}

export function parseLedger(data: unknown): LedgerItem[] {
  const items =
    isRecord(data) && Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : []
  const out: LedgerItem[] = []
  for (const e of items) {
    if (!isRecord(e)) continue
    out.push({
      id: str(e, 'id'),
      type: str(e, 'type'),
      amount: num(e.amount),
      roundId: str(e, 'round_id'),
      createdAt: str(e, 'created_at'),
    })
  }
  return out
}

export function parseRounds(data: unknown): RoundData[] {
  const items = isRecord(data) && Array.isArray(data.items) ? data.items : []
  const out: RoundData[] = []
  for (const r of items) {
    if (isRecord(r)) out.push(parseRound(r))
  }
  return out
}

export function parseCatalog(published: unknown, previews: unknown): CatalogItem[] {
  const out: CatalogItem[] = []
  const pub = isRecord(published) && Array.isArray(published.items) ? published.items : []
  for (const p of pub) {
    if (!isRecord(p) || typeof p.version_id !== 'string') continue
    out.push({
      id: p.version_id,
      label: str(p, 'label', p.version_id),
      mode: str(p, 'mode'),
      geometry: str(p, 'geometry'),
      source: 'published',
    })
  }
  const prev = isRecord(previews) && Array.isArray(previews.items) ? previews.items : []
  for (const p of prev) {
    if (!isRecord(p) || typeof p.snapshot_id !== 'string') continue
    out.push({
      id: p.snapshot_id,
      label: str(p, 'label', p.snapshot_id),
      mode: str(p, 'mode'),
      geometry: str(p, 'geometry'),
      source: 'preview',
    })
  }
  return out
}

/** Positive modulo. */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

/** Visible window for a reel: matches mathcore BuildVisibleGrid (stop = top row). */
export function windowAt(strip: string[], stop: number, rows: number): string[] {
  const n = strip.length
  if (n === 0) return []
  const out: string[] = []
  for (let y = 0; y < rows; y++) out.push(strip[mod(stop + y, n)])
  return out
}

/**
 * Target reel position for landing. Reels scroll downward, so the top index decreases.
 * Returns a position <= current - minTravel that is congruent to stop modulo strip length.
 */
export function landingTarget(
  current: number,
  stop: number,
  stripLength: number,
  minTravel: number,
): number {
  const base = current - minTravel
  const k = Math.floor((base - stop) / stripLength)
  return stop + k * stripLength
}

export type Cell = { col: number; row: number }

/** Unique cells covered by a set of wins. */
export function winCells(wins: WinInfo[]): Cell[] {
  const seen = new Set<string>()
  const out: Cell[] = []
  for (const w of wins) {
    for (let col = 0; col < 3; col++) {
      const key = `${col}:${w.rows[col]}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ col, row: w.rows[col] })
    }
  }
  return out
}

export function scatterCells(grid: string[][], symbols: SymbolInfo[]): Cell[] {
  const scatterIds = new Set(symbols.filter((s) => s.role === 'SCATTER').map((s) => s.id))
  if (scatterIds.size === 0) scatterIds.add('SCATTER')
  const out: Cell[] = []
  grid.forEach((col, c) => {
    col.forEach((sym, r) => {
      if (scatterIds.has(sym)) out.push({ col: c, row: r })
    })
  })
  return out
}

export type WinTier = 'none' | 'win' | 'big' | 'mega' | 'epic'

export function winTier(payout: number, stake: number): WinTier {
  if (payout <= 0 || stake <= 0) return 'none'
  const x = payout / stake
  if (x >= 50) return 'epic'
  if (x >= 25) return 'mega'
  if (x >= 10) return 'big'
  return 'win'
}

export function formatVC(value: number): string {
  const fixed = value.toFixed(2)
  return fixed.endsWith('.00') ? fixed.slice(0, -3) : fixed
}
