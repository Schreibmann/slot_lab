export function parseMetricNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const n = Number(value.trim().replace(',', '.'))
    if (Number.isFinite(n)) return n
  }
  return null
}

/** ratio 0..1 → "96.0%" */
export function formatPercent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits).replace(/\.0$/, '')}%`
}

export function volatilityWords(cv: number): string {
  if (cv < 1.5) return 'спокойная'
  if (cv < 3) return 'средняя'
  if (cv < 5) return 'высокая'
  return 'очень высокая'
}

export type ChanceSummary = {
  rtpPercent: string
  rtpNote: string
  hitPercent: string
  volatility: string
  volatilityDetail: string
}

export function summarizeChances(metrics: Record<string, unknown>): ChanceSummary | null {
  const rtp = parseMetricNumber(metrics.theoretical_rtp_scaled ?? metrics.raw_rtp)
  const hit = parseMetricNumber(metrics.any_base_hit_prob)
  const cv = parseMetricNumber(metrics.base_return_coef_of_variation)
  if (rtp === null && hit === null && cv === null) return null

  let rtpNote = 'Доля ставки, которая в среднем возвращается выигрышами.'
  if (rtp !== null && (rtp < 0.8 || rtp > 1.05)) {
    rtpNote =
      rtp > 1.05
        ? 'Слишком высокий возврат — уменьшите масштаб выплат или выплаты по символам.'
        : 'Ниже обычного (~96%). Увеличьте масштаб выплат, если нужен более высокий возврат.'
  }

  return {
    rtpPercent: rtp === null ? '—' : formatPercent(rtp, 1),
    rtpNote,
    hitPercent: hit === null ? '—' : formatPercent(hit, 1),
    volatility: cv === null ? '—' : volatilityWords(cv),
    volatilityDetail:
      cv === null
        ? ''
        : `Разброс выигрышей (коэффициент ${cv.toFixed(1)}): чем выше, тем реже крупные выигрыши и тем «рванее» ощущается игра.`,
  }
}
