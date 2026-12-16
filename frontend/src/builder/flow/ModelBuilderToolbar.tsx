type Props = {
  dirty: boolean
  saveState: string
  provenance: string
  busy: boolean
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

export function ModelBuilderToolbar(props: Props) {
  return (
    <div className="flow-toolbar">
      <span className="hint">
        {props.provenance === 'local' ? 'Локальный черновик' : 'Серверный черновик'} · {props.saveState}
        {props.dirty ? ' · есть правки' : ''}
      </span>
      <button type="button" className="secondary" onClick={props.onUndo}>Отменить</button>
      <button type="button" className="secondary" onClick={props.onRedo}>Повторить</button>
      <button type="button" className="secondary" onClick={props.onDuplicate}>Дублировать узел</button>
      <button type="button" disabled={props.busy} onClick={props.onSave}>Сохранить</button>
      <button type="button" disabled={props.busy || !props.canCompile} onClick={props.onCompile}>Скомпилировать</button>
      <button type="button" disabled={props.busy} onClick={props.onValidate}>Проверить</button>
      <button type="button" disabled={props.busy} onClick={props.onAnalyze}>Шансы</button>
      <button type="button" disabled={props.busy} onClick={props.onMonteCarlo}>Monte Carlo</button>
      <button type="button" disabled={props.busy} onClick={props.onPublish}>Опубликовать</button>
      <button type="button" disabled={props.busy} onClick={props.onPlay}>Играть</button>
      <button type="button" className="secondary" onClick={props.onExport}>Экспорт</button>
      <button type="button" className="secondary" onClick={props.onImport}>Импорт</button>
    </div>
  )
}
