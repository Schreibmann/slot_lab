import type { Template } from '../api'
import { decimalToRat, ratToDecimal, reelSum, stripFromCounts, waysCount } from './mapDefinition'
import {
  PAYLINES_3X3,
  PAYLINES_3X5,
  type BuilderModel,
  type BuilderSectionId,
  type SymbolRole,
} from './types'

function copyLine(line: [number, number, number]): [number, number, number] {
  return [line[0], line[1], line[2]]
}

function copyLines(lines: Array<[number, number, number]>): Array<[number, number, number]> {
  return lines.map(copyLine)
}

function roleFromSelect(value: string): SymbolRole {
  if (value === 'WILD' || value === 'SCATTER' || value === 'REGULAR') return value
  return 'REGULAR'
}

type CommonProps = {
  model: BuilderModel
  onChange: (next: BuilderModel) => void
  modelName: string
  onNameChange: (name: string) => void
}

export function SectionBody(
  props: CommonProps & {
    section: BuilderSectionId
    templates: Template[]
    onCreateFromTemplate: (templateId: string) => void
    localIssues: string[]
    validationMessages: string[]
    validationStatus: string
    analysisText: string
    onSave: () => void
    onCheck: () => void
    onAnalyze: () => void
    onPublish: () => void
    onPlay: () => void
    busy: boolean
    canCheck: boolean
    canAnalyze: boolean
    canPublish: boolean
    canPlay: boolean
    analyzeHint: string
  },
) {
  switch (props.section) {
    case 'start':
      return (
        <StartSection templates={props.templates} onCreate={props.onCreateFromTemplate} busy={props.busy} />
      )
    case 'name':
      return <NameSection name={props.modelName} onChange={props.onNameChange} />
    case 'field':
      return <FieldSection model={props.model} onChange={props.onChange} />
    case 'symbols':
      return <SymbolsSection model={props.model} onChange={props.onChange} />
    case 'strips':
      return <StripsSection model={props.model} onChange={props.onChange} />
    case 'lines':
      return <LinesSection model={props.model} onChange={props.onChange} />
    case 'paytable':
      return <PaytableSection model={props.model} onChange={props.onChange} />
    case 'features':
      return <FeaturesSection model={props.model} onChange={props.onChange} />
    case 'scale':
      return <ScaleSection model={props.model} onChange={props.onChange} onSave={props.onSave} busy={props.busy} />
    case 'check':
      return (
        <CheckSection
          localIssues={props.localIssues}
          validationMessages={props.validationMessages}
          validationStatus={props.validationStatus}
          onCheck={props.onCheck}
          busy={props.busy}
          canCheck={props.canCheck}
        />
      )
    case 'chances':
      return (
        <ChancesSection
          analysisText={props.analysisText}
          onAnalyze={props.onAnalyze}
          busy={props.busy}
          canAnalyze={props.canAnalyze}
          hint={props.analyzeHint}
        />
      )
    case 'publish':
      return (
        <PublishSection onPublish={props.onPublish} busy={props.busy} canPublish={props.canPublish} />
      )
    case 'play':
      return <PlaySection onPlay={props.onPlay} busy={props.busy} canPlay={props.canPlay} />
    default:
      return null
  }
}

function StartSection(props: {
  templates: Template[]
  onCreate: (id: string) => void
  busy: boolean
}) {
  return (
    <div className="section-body">
      <h2>Старт</h2>
      <p className="hint">Выберите готовый тип игры — конструктор подставит барабаны, линии и выплаты.</p>
      <div className="template-grid">
        {props.templates.map((t) => (
          <button
            key={t.id}
            type="button"
            className="template-card"
            disabled={props.busy}
            onClick={() => props.onCreate(t.id)}
          >
            <strong>{t.label}</strong>
            <span>{t.mode === 'ALL_WAYS' ? 'Все пути' : 'Линии'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function NameSection(props: { name: string; onChange: (v: string) => void }) {
  return (
    <div className="section-body">
      <h2>Название</h2>
      <p className="hint">Как модель будет отображаться в лаборатории и эмуляторе.</p>
      <label>
        Имя модели
        <input value={props.name} onChange={(e) => props.onChange(e.target.value)} maxLength={80} />
      </label>
    </div>
  )
}

function FieldSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  function applyGeometry(rows: 3 | 5) {
    if (rows === props.model.geometry.visibleRows) return
    const ok = window.confirm(
      'Смена размера поля сбросит линии на стандартные для этого размера. Анализ и проверка станут неактуальны. Продолжить?',
    )
    if (!ok) return
    props.onChange({
      ...props.model,
      geometry: { reelCount: 3, visibleRows: rows },
      lines: rows === 3 ? copyLines(PAYLINES_3X3) : copyLines(PAYLINES_3X5),
    })
  }

  function applyMode(mode: 'PAYLINES' | 'ALL_WAYS') {
    if (mode === props.model.mode) return
    if (mode === 'PAYLINES' && props.model.lines.length === 0) {
      const rows = props.model.geometry.visibleRows
      props.onChange({
        ...props.model,
        mode,
        lines: rows === 5 ? copyLines(PAYLINES_3X5) : copyLines(PAYLINES_3X3),
      })
      return
    }
    props.onChange({ ...props.model, mode })
  }

  return (
    <div className="section-body">
      <h2>Поле</h2>
      <p className="hint">Размер видимого поля и способ подсчёта выигрышей.</p>
      <div className="choice-row">
        <button type="button" className={props.model.geometry.visibleRows === 3 ? 'choice on' : 'choice'} onClick={() => applyGeometry(3)}>
          3×3
        </button>
        <button type="button" className={props.model.geometry.visibleRows === 5 ? 'choice on' : 'choice'} onClick={() => applyGeometry(5)}>
          3×5
        </button>
      </div>
      <div className="choice-row">
        <button type="button" className={props.model.mode === 'PAYLINES' ? 'choice on' : 'choice'} onClick={() => applyMode('PAYLINES')}>
          Линии
        </button>
        <button type="button" className={props.model.mode === 'ALL_WAYS' ? 'choice on' : 'choice'} onClick={() => applyMode('ALL_WAYS')}>
          Все пути
        </button>
      </div>
      {props.model.mode === 'ALL_WAYS' ? (
        <p className="hint">Сейчас доступно {waysCount(props.model.geometry.visibleRows)} путей.</p>
      ) : null}
    </div>
  )
}

function SymbolsSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  return (
    <div className="section-body">
      <h2>Символы</h2>
      <p className="hint">Подписи и роли. Идентификаторы используются математикой — меняйте осторожно.</p>
      <div className="symbol-table">
        {props.model.symbols.map((sym, idx) => (
          <div key={sym.id} className="symbol-row">
            <code>{sym.id}</code>
            <input
              value={sym.label}
              onChange={(e) => {
                const symbols = props.model.symbols.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                props.onChange({ ...props.model, symbols })
              }}
            />
            <select
              value={sym.role}
              onChange={(e) => {
                const role = roleFromSelect(e.target.value)
                const symbols = props.model.symbols.map((s, i) => (i === idx ? { ...s, role } : s))
                props.onChange({ ...props.model, symbols })
              }}
            >
              <option value="REGULAR">Обычный</option>
              <option value="WILD">Wild</option>
              <option value="SCATTER">Scatter</option>
            </select>
          </div>
        ))}
      </div>
    </div>
  )
}

function StripsSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  function setCount(reel: 0 | 1 | 2, id: string, value: number) {
    const next = props.model.stripCounts.map((c) => ({ ...c })) as BuilderModel['stripCounts']
    next[reel] = { ...next[reel], [id]: Math.max(0, Math.min(100, value)) }
    props.onChange({ ...props.model, stripCounts: next })
  }

  return (
    <div className="section-body">
      <h2>Барабаны</h2>
      <p className="hint">Задайте, сколько раз каждый символ встречается на ленте. На каждом барабане должно быть ровно 100 позиций.</p>
      <div className="strips-grid">
        {[0, 1, 2].map((reel) => {
          const r = reel as 0 | 1 | 2
          const sum = reelSum(props.model.stripCounts[r])
          const preview = stripFromCounts(props.model.stripCounts[r], props.model.symbols).slice(0, 24)
          return (
            <div key={reel} className="strip-panel">
              <header>
                <strong>Барабан {reel + 1}</strong>
                <span className={sum === 100 ? 'ok' : 'bad'}>{sum} / 100</span>
              </header>
              {props.model.symbols.map((sym) => (
                <label key={sym.id} className="count-row">
                  <span>{sym.label}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={props.model.stripCounts[r][sym.id] ?? 0}
                    onChange={(e) => setCount(r, sym.id, Number(e.target.value) || 0)}
                  />
                </label>
              ))}
              <div className="strip-preview" aria-label={`Превью барабана ${reel + 1}`}>
                {preview.map((id, i) => (
                  <span key={`${id}-${i}`} title={id}>
                    {id.slice(0, 2)}
                  </span>
                ))}
                <span className="more">…</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function LinesSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  if (props.model.mode === 'ALL_WAYS') {
    return (
      <div className="section-body">
        <h2>Линии</h2>
        <p className="hint">Режим «Все пути»: линии не используются. Сейчас {waysCount(props.model.geometry.visibleRows)} путей.</p>
      </div>
    )
  }

  function updateLine(index: number, col: 0 | 1 | 2, row: number) {
    const lines = props.model.lines.map((l, i) => {
      if (i !== index) return l
      const next: [number, number, number] = [l[0], l[1], l[2]]
      next[col] = row
      return next
    })
    props.onChange({ ...props.model, lines })
  }

  function addLine() {
    const mid = Math.min(1, props.model.geometry.visibleRows - 1)
    props.onChange({ ...props.model, lines: [...props.model.lines, [mid, mid, mid]] })
  }

  function removeLine(index: number) {
    props.onChange({ ...props.model, lines: props.model.lines.filter((_, i) => i !== index) })
  }

  function resetDefaults() {
    const lines = props.model.geometry.visibleRows === 5 ? copyLines(PAYLINES_3X5) : copyLines(PAYLINES_3X3)
    props.onChange({ ...props.model, lines })
  }

  return (
    <div className="section-body">
      <h2>Линии</h2>
      <p className="hint">Для каждой линии выберите ряд на каждом барабане (сверху вниз, начиная с 0).</p>
      <div className="line-actions">
        <button type="button" className="secondary" onClick={addLine}>
          Добавить линию
        </button>
        <button type="button" className="secondary" onClick={resetDefaults}>
          Стандартные линии
        </button>
      </div>
      <div className="lines-list">
        {props.model.lines.map((line, idx) => (
          <div key={idx} className="line-row">
            <span>#{idx + 1}</span>
            {([0, 1, 2] as const).map((col) => (
              <select
                key={col}
                value={line[col]}
                onChange={(e) => updateLine(idx, col, Number(e.target.value))}
              >
                {Array.from({ length: props.model.geometry.visibleRows }, (_, row) => (
                  <option key={row} value={row}>
                    ряд {row}
                  </option>
                ))}
              </select>
            ))}
            <div className="line-preview" aria-hidden="true">
              {Array.from({ length: props.model.geometry.visibleRows }, (_, row) => (
                <div key={row} className="line-preview__row">
                  {[0, 1, 2].map((col) => (
                    <span key={col} className={line[col] === row ? 'on' : ''} />
                  ))}
                </div>
              ))}
            </div>
            <button type="button" className="secondary" onClick={() => removeLine(idx)}>
              Удалить
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function PaytableSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  return (
    <div className="section-body">
      <h2>Выплаты</h2>
      <p className="hint">Множители за три одинаковых символа на линии или пути (в единицах ставки пути).</p>
      <div className="pay-table">
        {props.model.symbols
          .filter((s) => s.role !== 'SCATTER')
          .map((sym) => {
            const rat = props.model.paytable[sym.id] ?? { num: 1, den: 1 }
            return (
              <label key={sym.id}>
                {sym.label}
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={rat.num / rat.den}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    props.onChange({
                      ...props.model,
                      paytable: {
                        ...props.model.paytable,
                        [sym.id]: { num: Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0, den: 1 },
                      },
                    })
                  }}
                />
              </label>
            )
          })}
      </div>
    </div>
  )
}

function FeaturesSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  return (
    <div className="section-body">
      <h2>Бонусы</h2>
      <p className="hint">Пороги Scatter: сколько символов нужно, какая выплата и сколько бесплатных вращений.</p>
      <div className="tiers">
        {props.model.scatterTiers.map((tier, idx) => (
          <div key={idx} className="tier-row">
            <label>
              Порог
              <input
                type="number"
                min={1}
                max={15}
                value={tier.minCount}
                onChange={(e) => {
                  const scatterTiers = props.model.scatterTiers.map((t, i) =>
                    i === idx ? { ...t, minCount: Number(e.target.value) || 1 } : t,
                  )
                  props.onChange({ ...props.model, scatterTiers })
                }}
              />
            </label>
            <label>
              Множитель
              <input
                type="number"
                min={0}
                value={tier.awardMult}
                onChange={(e) => {
                  const scatterTiers = props.model.scatterTiers.map((t, i) =>
                    i === idx ? { ...t, awardMult: Number(e.target.value) || 0 } : t,
                  )
                  props.onChange({ ...props.model, scatterTiers })
                }}
              />
            </label>
            <label>
              Бесплатные вращения
              <input
                type="number"
                min={0}
                value={tier.freeSpins}
                onChange={(e) => {
                  const scatterTiers = props.model.scatterTiers.map((t, i) =>
                    i === idx ? { ...t, freeSpins: Number(e.target.value) || 0 } : t,
                  )
                  props.onChange({ ...props.model, scatterTiers })
                }}
              />
            </label>
          </div>
        ))}
      </div>
      <label>
        Множитель обычных выигрышей в бесплатных вращениях
        <input
          type="number"
          min={1}
          value={props.model.freeSpinStandardMult}
          onChange={(e) =>
            props.onChange({
              ...props.model,
              freeSpinStandardMult: Math.max(1, Number(e.target.value) || 1),
            })
          }
        />
      </label>
    </div>
  )
}

function ScaleSection(props: {
  model: BuilderModel
  onChange: (m: BuilderModel) => void
  onSave: () => void
  busy: boolean
}) {
  const decimal = ratToDecimal(props.model.payoutScale, 8)
  return (
    <div className="section-body">
      <h2>Ставка и масштаб</h2>
      <p className="hint">Масштаб выплат подгоняет итоговый возврат. Обычно это число чуть меньше или около 1.</p>
      <label>
        Масштаб выплат
        <input
          value={decimal}
          onChange={(e) => {
            const rat = decimalToRat(e.target.value)
            if (!rat) return
            props.onChange({ ...props.model, payoutScale: rat })
          }}
        />
      </label>
      <p className="hint">
        Точное значение: {props.model.payoutScale.num}/{props.model.payoutScale.den}
      </p>
      <button type="button" disabled={props.busy} onClick={props.onSave}>
        Сохранить
      </button>
    </div>
  )
}

function CheckSection(props: {
  localIssues: string[]
  validationMessages: string[]
  validationStatus: string
  onCheck: () => void
  busy: boolean
  canCheck: boolean
}) {
  const messages = [...props.localIssues, ...(props.validationMessages || [])]
  return (
    <div className="section-body">
      <h2>Проверка</h2>
      <p className="hint">Сначала исправьте замечания ниже, затем нажмите «Проверить».</p>
      <button type="button" disabled={props.busy || !props.canCheck} onClick={props.onCheck}>
        Проверить
      </button>
      {props.validationStatus ? (
        <p className="hint">
          Результат сервера:{' '}
          {props.validationStatus === 'PASSED' ? 'можно идти дальше' : props.validationStatus}
        </p>
      ) : null}
      {messages.length === 0 ? (
        <p className="ok-text">Локальных ошибок нет.</p>
      ) : (
        <ul className="issue-list">
          {messages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ChancesSection(props: {
  analysisText: string
  onAnalyze: () => void
  busy: boolean
  canAnalyze: boolean
  hint: string
}) {
  return (
    <div className="section-body">
      <h2>Шансы</h2>
      <p className="hint">{props.hint}</p>
      <button type="button" disabled={props.busy || !props.canAnalyze} onClick={props.onAnalyze}>
        Посчитать точно
      </button>
      {props.analysisText ? <pre className="metrics">{props.analysisText}</pre> : null}
    </div>
  )
}

function PublishSection(props: { onPublish: () => void; busy: boolean; canPublish: boolean }) {
  return (
    <div className="section-body">
      <h2>Публикация</h2>
      <p className="hint">Сделает проверенную версию доступной в эмуляторе как опубликованную модель.</p>
      <button type="button" disabled={props.busy || !props.canPublish} onClick={props.onPublish}>
        Опубликовать
      </button>
    </div>
  )
}

function PlaySection(props: { onPlay: () => void; busy: boolean; canPlay: boolean }) {
  return (
    <div className="section-body">
      <h2>Играть</h2>
      <p className="hint">Откроет эмулятор на preview (если ещё не опубликовано) или на опубликованной версии.</p>
      <button type="button" disabled={props.busy || !props.canPlay} onClick={props.onPlay}>
        Играть
      </button>
    </div>
  )
}
