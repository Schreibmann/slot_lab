import type { BuilderDiagnostic } from '../graph/diagnostics'

type Props = {
  diagnostics: BuilderDiagnostic[]
  compiled: boolean
  validationMessages: string[]
  onFocus: (nodeId?: string) => void
}

const SEVERITY_LABEL: Record<BuilderDiagnostic['severity'], string> = {
  ERROR: 'Ошибка',
  WARNING: 'Предупреждение',
  INFO: 'Сведение',
}

export function DiagnosticsPanel({ diagnostics, compiled, validationMessages, onFocus }: Props) {
  const messages = validationMessages.filter((item) => {
    const text = item.trim().toLowerCase()
    return text !== '' && text !== 'ok' && text !== 'passed'
  })
  return (
    <section className="flow-diagnostics" aria-live="polite">
      <h2>Проверка графа</h2>
      {!compiled ? (
        <p className="hint">Соберите модель, чтобы увидеть замечания по связям и настройкам.</p>
      ) : null}
      {compiled && diagnostics.length === 0 && messages.length === 0 ? (
        <p className="hint">Замечаний по графу нет.</p>
      ) : null}
      <ul className="issue-list">
        {diagnostics.map((item) => (
          <li
            key={`${item.code}:${item.nodeId ?? ''}:${item.edgeId ?? ''}:${item.fieldPath ?? ''}:${item.message}`}
          >
            <button type="button" className="secondary" onClick={() => onFocus(item.nodeId)}>
              {SEVERITY_LABEL[item.severity]}: {item.message}
            </button>
          </li>
        ))}
        {messages.map((item) => (
          <li key={item}>
            <p className="hint">{item}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
