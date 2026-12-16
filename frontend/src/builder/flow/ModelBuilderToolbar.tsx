type Props = {
  modelName: string
  dirty: boolean
  saveState: string
  provenance: string
  busy: boolean
  checked: boolean
  canCompile: boolean
  onSave: () => void
  onCompile: () => void
  onValidate: () => void
  onAnalyze: () => void
  onMonteCarlo: () => void
  onPublish: () => void
  onPlay: () => void
  onUndo: () => void
  onRedo: () => void
  onDuplicate: () => void
  onExport: () => void
  onImport: () => void
}

function saveLabel(saveState: string, dirty: boolean): string {
  if (saveState === 'SAVING') return 'Сохранение…'
  if (saveState === 'SAVE_ERROR') return 'Не удалось сохранить'
  if (saveState === 'CONFLICT') return 'Конфликт ревизии'
  if (dirty || saveState === 'DIRTY') return 'Есть правки'
  return 'Сохранено'
}

export function ModelBuilderToolbar(props: Props) {
  return (
    <div className="flow-toolbar">
      <div className="flow-toolbar__meta">
        <strong>{props.modelName || 'Без названия'}</strong>
        <span className="hint">
          {props.provenance === 'local' ? 'Локальный черновик' : 'Серверный черновик'} ·{' '}
          {saveLabel(props.saveState, props.dirty)}
        </span>
      </div>
      <div className="flow-toolbar__group">
        <button type="button" className="secondary" onClick={props.onUndo}>
          Отменить
        </button>
        <button type="button" className="secondary" onClick={props.onRedo}>
          Повторить
        </button>
        <button type="button" className="secondary" onClick={props.onDuplicate}>
          Дублировать узел
        </button>
        <button type="button" className="secondary" disabled={props.busy} onClick={props.onSave}>
          Сохранить
        </button>
      </div>
      <div className="flow-toolbar__group flow-toolbar__group--end">
        <button
          type="button"
          className="secondary"
          disabled={props.busy || !props.canCompile}
          onClick={props.onCompile}
        >
          Собрать модель
        </button>
        <button type="button" className="secondary" disabled={props.busy} onClick={props.onAnalyze}>
          Шансы
        </button>
        <button
          type="button"
          className="secondary"
          disabled={props.busy}
          onClick={props.onMonteCarlo}
        >
          Monte Carlo
        </button>
        <button type="button" className="secondary" disabled={props.busy} onClick={props.onPublish}>
          Опубликовать
        </button>
        <button type="button" className="secondary" onClick={props.onExport}>
          Экспорт
        </button>
        <button type="button" className="secondary" onClick={props.onImport}>
          Импорт
        </button>
        {props.checked ? (
          <button type="button" disabled={props.busy} onClick={props.onPlay}>
            Играть
          </button>
        ) : (
          <button type="button" disabled={props.busy} onClick={props.onValidate}>
            Проверить
          </button>
        )}
      </div>
    </div>
  )
}
