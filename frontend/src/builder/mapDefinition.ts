import {
  type BuilderModel,
  type BuilderSymbol,
  DEFAULT_PAYTABLE,
  DEFAULT_SCATTER_TIERS,
  DEFAULT_SYMBOLS,
  type ScatterTier,
  type SymbolRole,
  type WireRat,
} from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asRat(value: unknown, fallback: WireRat): WireRat {
  if (!isRecord(value)) return fallback
  const num = value.num
  const den = value.den
  if (typeof num !== 'number' || typeof den !== 'number' || den === 0) return fallback
  return { num, den }
}

function emptyCounts(symbols: BuilderSymbol[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of symbols) out[s.id] = 0
  return out
}

export function countsFromStrip(strip: string[], symbols: BuilderSymbol[]): Record<string, number> {
  const counts = emptyCounts(symbols)
  for (const id of strip) {
    counts[id] = (counts[id] ?? 0) + 1
  }
  return counts
}

export function stripFromCounts(
  counts: Record<string, number>,
  symbols: BuilderSymbol[],
): string[] {
  const out: string[] = []
  for (const s of symbols) {
    const n = counts[s.id] ?? 0
    for (let i = 0; i < n; i++) out.push(s.id)
  }
  while (out.length < 100) out.push(symbols[0]?.id ?? 'CHERRY')
  return out.slice(0, 100)
}

export function reelSum(counts: Record<string, number>): number {
  return Object.values(counts).reduce((a, b) => a + b, 0)
}

export function waysCount(visibleRows: number): number {
  return visibleRows * visibleRows * visibleRows
}

export function ratToDecimal(r: WireRat, digits = 6): string {
  if (r.den === 0) return '0'
  const v = r.num / r.den
  return v.toFixed(digits).replace(/\.?0+$/, '') || '0'
}

/** True while the user may still be typing a decimal (e.g. "0." or "1,5"). */
export function isDecimalTyping(text: string): boolean {
  return /^-?\d*[.,]?\d*$/.test(text.trim())
}

export function decimalToRat(text: string): WireRat | null {
  const trimmed = text.trim().replace(',', '.')
  if (!trimmed || trimmed === '-' || trimmed === '.') return null
  // Incomplete trailing separator — keep typing, do not commit yet.
  if (trimmed.endsWith('.')) return null
  if (/^-?\d+$/.test(trimmed)) {
    return { num: Number(trimmed), den: 1 }
  }
  const leadingDot = /^(-?)(\.\d+)$/.exec(trimmed)
  if (leadingDot) {
    const sign = leadingDot[1] === '-' ? -1 : 1
    const frac = leadingDot[2].slice(1)
    const den = 10 ** frac.length
    return { num: sign * Number(frac), den }
  }
  const m = /^(-?)(\d+)\.(\d+)$/.exec(trimmed)
  if (!m) return null
  const sign = m[1] === '-' ? -1 : 1
  const whole = m[2]
  const frac = m[3]
  const den = 10 ** frac.length
  const num = sign * (Number(whole) * den + Number(frac))
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null
  return { num, den }
}

function parseRole(value: unknown): SymbolRole {
  if (value === 'WILD' || value === 'SCATTER' || value === 'REGULAR') return value
  return 'REGULAR'
}

export function wireToBuilder(definition: unknown): BuilderModel {
  const def = isRecord(definition) ? definition : {}
  const geometryRaw = isRecord(def.geometry) ? def.geometry : {}
  const visibleRows =
    typeof geometryRaw.visible_rows === 'number' &&
    (geometryRaw.visible_rows === 3 || geometryRaw.visible_rows === 5)
      ? geometryRaw.visible_rows
      : 3
  const mode = def.mode === 'ALL_WAYS' ? 'ALL_WAYS' : 'PAYLINES'

  let symbols: BuilderSymbol[] = DEFAULT_SYMBOLS.map((s) => ({ ...s }))
  if (Array.isArray(def.symbols) && def.symbols.length > 0) {
    const parsed: BuilderSymbol[] = []
    for (const item of def.symbols) {
      if (!isRecord(item) || typeof item.id !== 'string') continue
      parsed.push({
        id: item.id,
        label: typeof item.label === 'string' ? item.label : item.id,
        role: parseRole(item.role),
      })
    }
    if (parsed.length > 0) symbols = parsed
  }

  const stripsRaw = Array.isArray(def.strips) ? def.strips : []
  const stripCounts: BuilderModel['stripCounts'] = [
    emptyCounts(symbols),
    emptyCounts(symbols),
    emptyCounts(symbols),
  ]
  for (let r = 0; r < 3; r++) {
    const strip = stripsRaw[r]
    if (Array.isArray(strip)) {
      stripCounts[r] = countsFromStrip(
        strip.filter((x): x is string => typeof x === 'string'),
        symbols,
      )
    }
  }

  const lines: Array<[number, number, number]> = []
  if (Array.isArray(def.lines)) {
    for (const line of def.lines) {
      if (
        Array.isArray(line) &&
        line.length === 3 &&
        typeof line[0] === 'number' &&
        typeof line[1] === 'number' &&
        typeof line[2] === 'number'
      ) {
        lines.push([line[0], line[1], line[2]])
      }
    }
  }

  const paytable: Record<string, WireRat> = { ...DEFAULT_PAYTABLE }
  if (isRecord(def.paytable)) {
    for (const [id, rat] of Object.entries(def.paytable)) {
      paytable[id] = asRat(rat, paytable[id] ?? { num: 1, den: 1 })
    }
  }

  let scatterTiers = DEFAULT_SCATTER_TIERS.map((t) => ({ ...t }))
  let freeSpinStandardMult = 2
  let allowScatterRetrigger = false
  if (isRecord(def.features)) {
    if (typeof def.features.free_spin_standard_mult === 'number') {
      freeSpinStandardMult = def.features.free_spin_standard_mult
    }
    allowScatterRetrigger = Boolean(def.features.allow_scatter_retrigger)
    if (Array.isArray(def.features.scatter_tiers) && def.features.scatter_tiers.length > 0) {
      const tiers: ScatterTier[] = []
      for (const t of def.features.scatter_tiers) {
        if (!isRecord(t)) continue
        if (
          typeof t.min_count !== 'number' ||
          typeof t.award_mult !== 'number' ||
          typeof t.free_spins !== 'number'
        ) {
          continue
        }
        tiers.push({ minCount: t.min_count, awardMult: t.award_mult, freeSpins: t.free_spins })
      }
      if (tiers.length > 0) scatterTiers = tiers
    }
  }

  const capabilities = Array.isArray(def.capabilities)
    ? def.capabilities.filter((c): c is string => typeof c === 'string')
    : []

  return {
    schemaVersion: typeof def.schema_version === 'string' ? def.schema_version : '1',
    profileId: typeof def.profile_id === 'string' ? def.profile_id : '',
    geometry: { reelCount: 3, visibleRows },
    mode,
    symbols,
    stripCounts,
    lines,
    paytable,
    scatterTiers,
    freeSpinStandardMult,
    allowScatterRetrigger,
    payoutScale: asRat(def.payout_scale, { num: 1, den: 1 }),
    capabilities,
  }
}

export function builderToWire(model: BuilderModel): Record<string, unknown> {
  const strips = model.stripCounts.map((counts) => stripFromCounts(counts, model.symbols))
  const paytable: Record<string, WireRat> = {}
  for (const [id, rat] of Object.entries(model.paytable)) {
    paytable[id] = { num: rat.num, den: rat.den }
  }
  return {
    schema_version: model.schemaVersion || '1',
    profile_id: model.profileId,
    geometry: {
      reel_count: 3,
      visible_rows: model.geometry.visibleRows,
    },
    mode: model.mode,
    strips,
    lines: model.mode === 'PAYLINES' ? model.lines : [],
    payout_scale: model.payoutScale,
    capabilities: model.capabilities,
    symbols: model.symbols.map((s) => ({ id: s.id, label: s.label, role: s.role })),
    paytable,
    features: {
      scatter_tiers: model.scatterTiers.map((t) => ({
        min_count: t.minCount,
        award_mult: t.awardMult,
        free_spins: t.freeSpins,
      })),
      free_spin_standard_mult: model.freeSpinStandardMult,
      allow_scatter_retrigger: model.allowScatterRetrigger,
    },
  }
}

export function validateBuilderLocal(model: BuilderModel): string[] {
  const issues: string[] = []
  for (let r = 0; r < 3; r++) {
    const sum = reelSum(model.stripCounts[r])
    if (sum !== 100) {
      issues.push(`Барабаны: на барабане ${r + 1} должно быть 100 позиций (сейчас ${sum}).`)
    }
  }
  if (model.mode === 'PAYLINES' && model.lines.length === 0) {
    issues.push('Линии: добавьте хотя бы одну линию.')
  }
  if (model.mode === 'PAYLINES') {
    for (let i = 0; i < model.lines.length; i++) {
      const line = model.lines[i]
      for (let c = 0; c < 3; c++) {
        if (line[c] < 0 || line[c] >= model.geometry.visibleRows) {
          issues.push(`Линии: линия ${i + 1} выходит за пределы поля.`)
          break
        }
      }
    }
  }
  if (model.payoutScale.den <= 0 || model.payoutScale.num <= 0) {
    issues.push('Ставка и масштаб: масштаб выплат должен быть больше нуля.')
  }
  if (model.scatterTiers.length === 0) {
    issues.push('Бонусы: задайте хотя бы один порог Scatter.')
  }
  return issues
}
