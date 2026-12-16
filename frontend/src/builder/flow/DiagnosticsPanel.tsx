import type { BuilderDiagnostic } from '../graph/diagnostics'

type Props = {
  diagnostics: BuilderDiagnostic[]
  onFocus: (nodeId?: string) => void
}

export function DiagnosticsPanel({ diagnostics, onFocus }: Props) {
  return (
    <section className="flow-diagnostics" aria-live="polite">
      <h2>Диагностика</h2>
      {diagnostics.length === 0 ? <p className="hint">Ошибок графа нет.</p> : null}
      <ul className="issue-list">
        {diagnostics.map((item, index) => (
          <li key={`${item.code}-${index}`}>
            <button type="button" className="secondary" onClick={() => onFocus(item.nodeId)}>
              {item.severity}: {item.code} — {item.message}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
