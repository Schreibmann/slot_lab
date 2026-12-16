type Props = {
  targetRtp: string
  theoretical: string
  empirical: string
  analysisNote: string
}

export function AnalysisPanel({ targetRtp, theoretical, empirical, analysisNote }: Props) {
  return (
    <section className="flow-analysis">
      <h2>Метрики</h2>
      <div className="chance-cards">
        <article className="chance-card">
          <span>Целевой RTP (TARGET)</span>
          <strong>{targetRtp}</strong>
          <p>Это ограничение дизайна, не достигнутый результат.</p>
        </article>
        <article className="chance-card">
          <span>Теоретический RTP</span>
          <strong>{theoretical}</strong>
          <p>{analysisNote}</p>
        </article>
        <article className="chance-card">
          <span>Эмпирический RTP (EMPIRICAL)</span>
          <strong>{empirical}</strong>
          <p>Выборочный результат Monte Carlo, не доказательство теории.</p>
        </article>
      </div>
    </section>
  )
}
