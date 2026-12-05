type Props = {
  modelName: string
  hasWorkspace: boolean
  dirty: boolean
  checkStatus: string
  chancesReady: boolean
  chancesStale: boolean
  published: boolean
  busy: boolean
  statusText: string
}

export function StatusRail(props: Props) {
  const stateLabel = !props.hasWorkspace
    ? 'Нет модели'
    : props.published
      ? 'Опубликовано'
      : props.checkStatus === 'PASSED'
        ? 'Проверено'
        : 'Черновик'

  return (
    <aside className="status-rail" aria-live="polite">
      <p className="status-rail__brand">Статус</p>
      <div className="status-rail__block">
        <span>Состояние</span>
        <strong>{stateLabel}</strong>
      </div>
      <div className="status-rail__block">
        <span>Модель</span>
        <strong>{props.modelName || '—'}</strong>
      </div>
      <div className="status-rail__block">
        <span>Правки</span>
        <strong>{props.dirty ? 'Есть несохранённые' : 'Сохранено'}</strong>
      </div>
      <div className="status-rail__block">
        <span>Проверка</span>
        <strong>
          {props.checkStatus === 'PASSED'
            ? 'Прошла'
            : props.checkStatus === 'FAILED'
              ? 'Есть ошибки'
              : 'Ещё не запускали'}
        </strong>
      </div>
      <div className="status-rail__block">
        <span>Шансы</span>
        <strong>
          {!props.chancesReady
            ? 'Не посчитаны'
            : props.chancesStale
              ? 'Устарели после правок'
              : 'Актуальны'}
        </strong>
      </div>
      <p className="status-rail__note">{props.busy ? 'Идёт операция…' : props.statusText}</p>
    </aside>
  )
}
