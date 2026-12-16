type Props = {
  targetRtp: string
  theoretical: string
  empirical: string
  analysisNote: string
  stale: boolean
}

function displayMetric(value: string): string {
  if (value === 'UNAVAILABLE') return 'Недоступен'
  if (value === 'THEORETICAL_EXACT') return 'Есть точный отчёт'
  return value
}

export function AnalysisPanel({ targetRtp, theoretical, empirical, analysisNote, stale }: Props) {
  return (
    <section className="flow-analysis">
      <h2>Метрики</h2>
      <dl className="metrics-list">
        <div>
          <dt>Целевой RTP</dt>
          <dd>{targetRtp}</dd>
          <p>Ограничение дизайна, не достигнутый результат.</p>
        </div>
        <div>
          <dt>Теоретический RTP</dt>
          <dd>{displayMetric(theoretical)}</dd>
          <p>{stale ? 'Устарело после правок. Посчитайте шансы снова.' : analysisNote}</p>
        </div>
        <div>
          <dt>Эмпирический RTP</dt>
          <dd>{displayMetric(empirical)}</dd>
          <p>Выборочный результат Monte Carlo, не доказательство теории.</p>
        </div>
      </dl>
    </section>
  )
}
