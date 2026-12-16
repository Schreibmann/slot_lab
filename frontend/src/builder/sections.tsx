import { useEffect, useState } from 'react'
import type { Template } from '../api'
import { formatPercent, parseMetricNumber, summarizeChances } from './formatMetrics'
import {
  decimalToRat,
  isDecimalTyping,
  ratToDecimal,
  reelSum,
  stripFromCounts,
  waysCount,
} from './mapDefinition'
import {
  type BuilderModel,
  type BuilderSectionId,
  PAYLINES_3X3,
  PAYLINES_3X5,
  type SymbolRole,
  type WireRat,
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
    featurePart?: 'all' | 'scatter' | 'freeSpins'
    hideFormActions?: boolean
    templates: Template[]
    onCreateFromTemplate: (templateId: string) => void
    localIssues: string[]
    validationMessages: string[]
    validationStatus: string
    analysisMetrics: Record<string, unknown> | null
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
    hasWorkspace: boolean
  },
) {
  switch (props.section) {
    case 'start':
      return (
        <StartSection
          templates={props.templates}
          onCreate={props.onCreateFromTemplate}
          busy={props.busy}
          hasWorkspace={props.hasWorkspace}
        />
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
      return (
        <FeaturesSection
          model={props.model}
          onChange={props.onChange}
          part={props.featurePart ?? 'all'}
        />
      )
    case 'scale':
      return (
        <ScaleSection
          model={props.model}
          onChange={props.onChange}
          onSave={props.onSave}
          busy={props.busy}
          analysisMetrics={props.analysisMetrics}
          hideFormActions={props.hideFormActions}
        />
      )
    case 'check':
      return (
        <CheckSection
          localIssues={props.localIssues}
          validationMessages={props.validationMessages}
          validationStatus={props.validationStatus}
          onCheck={props.onCheck}
          busy={props.busy}
          canCheck={props.canCheck}
          hasWorkspace={props.hasWorkspace}
          hideFormActions={props.hideFormActions}
        />
      )
    case 'chances':
      return (
        <ChancesSection
          analysisMetrics={props.analysisMetrics}
          onAnalyze={props.onAnalyze}
          busy={props.busy}
          canAnalyze={props.canAnalyze}
          hint={props.analyzeHint}
        />
      )
    case 'publish':
      return (
        <PublishSection
          onPublish={props.onPublish}
          busy={props.busy}
          canPublish={props.canPublish}
        />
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
  hasWorkspace: boolean
}) {
  return (
    <div className="section-body">
      <h2>Старт</h2>
      <p className="hint">
        {props.hasWorkspace
          ? 'Модель уже создана. Можно выбрать другой шаблон — откроется новый черновик.'
          : 'Сначала выберите тип игры. Пока шаблон не выбран, остальные шаги и кнопки недоступны.'}
      </p>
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

  return (
    <div className="section-body">
      <h2>Поле</h2>
      <p className="hint">Размер видимого поля.</p>
      <div className="choice-row">
        <button
          type="button"
          className={props.model.geometry.visibleRows === 3 ? 'choice on' : 'choice'}
          onClick={() => applyGeometry(3)}
        >
          3×3
        </button>
        <button
          type="button"
          className={props.model.geometry.visibleRows === 5 ? 'choice on' : 'choice'}
          onClick={() => applyGeometry(5)}
        >
          3×5
        </button>
      </div>
      <p className="hint">Способ подсчёта выигрышей задаётся в узле «Оценка выигрыша».</p>
    </div>
  )
}

function SymbolsSection(props: { model: BuilderModel; onChange: (m: BuilderModel) => void }) {
  return (
    <div className="section-body">
      <h2>Символы</h2>
      <p className="hint">
        Подписи и роли. Идентификаторы используются математикой — меняйте осторожно.
      </p>
      <div className="symbol-table">
        {props.model.symbols.map((sym, idx) => (
          <div key={sym.id} className="symbol-row">
            <code>{sym.id}</code>
            <input
              aria-label={`Подпись символа ${sym.id}`}
              value={sym.label}
              onChange={(e) => {
                const symbols = props.model.symbols.map((s, i) =>
                  i === idx ? { ...s, label: e.target.value } : s,
                )
                props.onChange({ ...props.model, symbols })
              }}
            />
            <select
              aria-label={`Роль символа ${sym.id}`}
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
      <p className="hint">
        Задайте, сколько раз каждый символ встречается на ленте. На каждом барабане должно быть
        ровно 100 позиций.
      </p>
      <div className="strips-grid">
        {[0, 1, 2].map((reel) => {
          const r = reel as 0 | 1 | 2
          const sum = reelSum(props.model.stripCounts[r])
          const preview = stripFromCounts(props.model.stripCounts[r], props.model.symbols).slice(
            0,
            24,
          )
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
              <div className="strip-preview" role="img" aria-label={`Превью барабана ${reel + 1}`}>
                {preview
                  .map((id, position) => ({ id, position }))
                  .map((cell) => (
                    <span key={`${cell.position}-${cell.id}`} title={cell.id}>
                      {cell.id.slice(0, 2)}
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

  const modeRow = (
    <div className="choice-row">
      <button
        type="button"
        className={props.model.mode === 'PAYLINES' ? 'choice on' : 'choice'}
        onClick={() => applyMode('PAYLINES')}
      >
        Линии
      </button>
      <button
        type="button"
        className={props.model.mode === 'ALL_WAYS' ? 'choice on' : 'choice'}
        onClick={() => applyMode('ALL_WAYS')}
      >
        Все пути
      </button>
    </div>
  )

  if (props.model.mode === 'ALL_WAYS') {
    return (
      <div className="section-body">
        <h2>Оценка выигрыша</h2>
        {modeRow}
        <p className="hint">
          Режим «Все пути»: линии не используются. Сейчас{' '}
          {waysCount(props.model.geometry.visibleRows)} путей.
        </p>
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
    const lines =
      props.model.geometry.visibleRows === 5 ? copyLines(PAYLINES_3X5) : copyLines(PAYLINES_3X3)
    props.onChange({ ...props.model, lines })
  }

  return (
    <div className="section-body">
      <h2>Оценка выигрыша</h2>
      {modeRow}
      <p className="hint">
        Для каждой линии выберите ряд на каждом барабане (сверху вниз, начиная с 0).
      </p>
      <div className="line-actions">
        <button type="button" className="secondary" onClick={addLine}>
          Добавить линию
        </button>
        <button type="button" className="secondary" onClick={resetDefaults}>
          Стандартные линии
        </button>
      </div>
      <div className="lines-list">
        {props.model.lines
          .map((line, index) => ({ line, index }))
          .map(({ line, index }) => (
            <div key={`line-${index}-${line.join('-')}`} className="line-row">
              <span>#{index + 1}</span>
              {([0, 1, 2] as const).map((col) => (
                <select
                  key={col}
                  value={line[col]}
                  onChange={(e) => updateLine(index, col, Number(e.target.value))}
                >
                  {Array.from({ length: props.model.geometry.visibleRows }, (_, row) => row).map(
                    (row) => (
                      <option key={row} value={row}>
                        ряд {row}
                      </option>
                    ),
                  )}
                </select>
              ))}
              <div className="line-preview" aria-hidden="true">
                {Array.from({ length: props.model.geometry.visibleRows }, (_, row) => row).map(
                  (row) => (
                    <div key={row} className="line-preview__row">
                      {[0, 1, 2].map((col) => (
                        <span key={col} className={line[col] === row ? 'on' : ''} />
                      ))}
                    </div>
                  ),
                )}
              </div>
              <button type="button" className="secondary" onClick={() => removeLine(index)}>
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
      <p className="hint">
        Множители за три одинаковых символа на линии или пути (в единицах ставки пути).
      </p>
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
                        [sym.id]: {
                          num: Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0,
                          den: 1,
                        },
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

function FeaturesSection(props: {
  model: BuilderModel
  onChange: (m: BuilderModel) => void
  part: 'all' | 'scatter' | 'freeSpins'
}) {
  const showScatter = props.part !== 'freeSpins'
  const showFreeSpins = props.part !== 'scatter'
  return (
    <div className="section-body">
      <h2>
        {props.part === 'freeSpins'
          ? 'Бесплатные вращения'
          : props.part === 'scatter'
            ? 'Scatter'
            : 'Бонусы'}
      </h2>
      {showScatter ? (
        <p className="hint">
          Пороги Scatter: сколько символов нужно, какая выплата и сколько бесплатных вращений.
        </p>
      ) : null}
      {showScatter ? (
        <div className="tiers">
          {props.model.scatterTiers
            .map((tier, index) => ({ tier, index }))
            .map(({ tier, index }) => (
              <div key={`scatter-${index}-${tier.minCount}`} className="tier-row">
                <label>
                  Порог
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={tier.minCount}
                    onChange={(e) => {
                      const scatterTiers = props.model.scatterTiers.map((t, i) =>
                        i === index ? { ...t, minCount: Number(e.target.value) || 1 } : t,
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
                        i === index ? { ...t, awardMult: Number(e.target.value) || 0 } : t,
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
                        i === index ? { ...t, freeSpins: Number(e.target.value) || 0 } : t,
                      )
                      props.onChange({ ...props.model, scatterTiers })
                    }}
                  />
                </label>
              </div>
            ))}
        </div>
      ) : null}
      {showFreeSpins ? (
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
      ) : null}
    </div>
  )
}

function scaleFromTarget(rawRtp: number, targetRatio: number): WireRat | null {
  if (rawRtp <= 0) return null
  return decimalToRat((targetRatio / rawRtp).toFixed(8))
}

function ScaleSection(props: {
  model: BuilderModel
  onChange: (m: BuilderModel) => void
  onSave: () => void
  busy: boolean
  analysisMetrics: Record<string, unknown> | null
  hideFormActions?: boolean
}) {
  const _scaleKey = `${props.model.payoutScale.num}/${props.model.payoutScale.den}`
  const [draft, setDraft] = useState(() => ratToDecimal(props.model.payoutScale, 8))
  useEffect(() => {
    setDraft(ratToDecimal(props.model.payoutScale, 8))
  }, [props.model.payoutScale])

  const parsedDraft = decimalToRat(draft)
  const scaleValue =
    parsedDraft && parsedDraft.den !== 0
      ? parsedDraft.num / parsedDraft.den
      : props.model.payoutScale.den === 0
        ? 0
        : props.model.payoutScale.num / props.model.payoutScale.den
  const rawRtp = props.analysisMetrics ? parseMetricNumber(props.analysisMetrics.raw_rtp) : null
  const previewRtp = rawRtp !== null && scaleValue > 0 ? rawRtp * scaleValue : null

  function applyTarget(percent: number) {
    if (rawRtp === null) return
    const next = scaleFromTarget(rawRtp, percent / 100)
    if (!next) return
    props.onChange({ ...props.model, payoutScale: next })
  }

  function commitDraft(text: string) {
    const normalized = text.replace(',', '.')
    if (!isDecimalTyping(normalized)) return
    setDraft(normalized)
    const rat = decimalToRat(normalized)
    if (!rat || rat.num <= 0) return
    props.onChange({ ...props.model, payoutScale: rat })
  }

  return (
    <div className="section-body">
      <h2>Ставка и масштаб</h2>
      <p className="hint">
        Это множитель ко <strong>всем выигрышам</strong> (линии, пути, Scatter). Барабаны и таблица
        выплат не меняются — меняется только итоговый размер выплат. Нужен, чтобы подогнать возврат
        игроку примерно к 96%.
      </p>
      <p className="hint">
        Больше множитель → выигрыши крупнее → возврат выше. Меньше → выигрыши скромнее → возврат
        ниже.
      </p>
      <label>
        Множитель выплат
        <input
          inputMode="decimal"
          value={draft}
          onChange={(e) => commitDraft(e.target.value)}
          onBlur={() => {
            const rat = decimalToRat(draft)
            if (rat && rat.num > 0) {
              setDraft(ratToDecimal(rat, 8))
              props.onChange({ ...props.model, payoutScale: rat })
            } else {
              setDraft(ratToDecimal(props.model.payoutScale, 8))
            }
          }}
        />
      </label>
      {previewRtp !== null ? (
        <p className="ok-text">
          Сейчас с этим множителем возврат игроку ≈ {formatPercent(previewRtp, 1)}
          {rawRtp !== null ? ` (без множителя было бы ≈ ${formatPercent(rawRtp, 1)})` : ''}.
        </p>
      ) : (
        <p className="hint">
          Чтобы увидеть прогноз возврата в процентах, сначала посчитайте шансы — тогда можно одной
          кнопкой подогнать множитель под 96%.
        </p>
      )}
      {props.hideFormActions ? (
        <button
          type="button"
          className="secondary"
          disabled={props.busy || rawRtp === null}
          onClick={() => applyTarget(96)}
        >
          Подстроить под 96%
        </button>
      ) : (
        <div className="line-actions">
          <button
            type="button"
            className="secondary"
            disabled={props.busy || rawRtp === null}
            onClick={() => applyTarget(96)}
          >
            Подстроить под 96%
          </button>
          <button type="button" disabled={props.busy} onClick={props.onSave}>
            Сохранить
          </button>
        </div>
      )}
    </div>
  )
}

function meaningfulMessages(messages: string[]): string[] {
  return messages.filter((m) => {
    const t = m.trim().toLowerCase()
    return t !== '' && t !== 'ok' && t !== 'passed'
  })
}

function CheckSection(props: {
  localIssues: string[]
  validationMessages: string[]
  validationStatus: string
  onCheck: () => void
  busy: boolean
  canCheck: boolean
  hasWorkspace: boolean
  hideFormActions?: boolean
}) {
  const localIssues = meaningfulMessages(props.localIssues)
  const serverIssues = meaningfulMessages(props.validationMessages || [])
  const passed = props.validationStatus === 'PASSED'
  const failed = props.validationStatus === 'FAILED'

  let hint = 'Здесь сервер проверит, что модель собрана корректно.'
  if (!props.hasWorkspace) {
    hint = 'Сначала выберите тип игры на вкладке «Старт» — без модели проверять нечего.'
  } else if (localIssues.length > 0) {
    hint = 'Исправьте замечания ниже, затем нажмите «Проверить».'
  } else if (!props.validationStatus) {
    hint = 'Замечаний нет. Нажмите «Проверить», чтобы подтвердить модель.'
  } else if (passed) {
    hint = 'Проверка пройдена. Можно считать шансы, публиковать или играть.'
  } else if (failed) {
    hint = 'Проверка не прошла. Исправьте ошибки ниже и проверьте снова.'
  }

  return (
    <div className="section-body">
      <h2>Проверка</h2>
      <p className="hint">
        {props.hideFormActions ? 'Результаты проверки появляются после «Проверить».' : hint}
      </p>
      {props.hideFormActions ? null : (
        <button type="button" disabled={props.busy || !props.canCheck} onClick={props.onCheck}>
          Проверить
        </button>
      )}
      {passed ? <p className="ok-text">Модель в порядке — можно идти дальше.</p> : null}
      {localIssues.length > 0 ? (
        <ul className="issue-list">
          {localIssues.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
      {failed && serverIssues.length > 0 ? (
        <ul className="issue-list">
          {serverIssues.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function ChancesSection(props: {
  analysisMetrics: Record<string, unknown> | null
  onAnalyze: () => void
  busy: boolean
  canAnalyze: boolean
  hint: string
}) {
  const summary = props.analysisMetrics ? summarizeChances(props.analysisMetrics) : null
  return (
    <div className="section-body">
      <h2>Шансы</h2>
      <p className="hint">{props.hint}</p>
      <button type="button" disabled={props.busy || !props.canAnalyze} onClick={props.onAnalyze}>
        Посчитать точно
      </button>
      {summary ? (
        <div className="chance-cards">
          <div className="chance-card">
            <span>Возврат игроку</span>
            <strong>{summary.rtpPercent}</strong>
            <p>{summary.rtpNote}</p>
          </div>
          <div className="chance-card">
            <span>Как часто бывает выигрыш</span>
            <strong>{summary.hitPercent}</strong>
            <p>Доля спинов, где есть хотя бы одна выплата или бонус.</p>
          </div>
          <div className="chance-card">
            <span>Характер игры</span>
            <strong>{summary.volatility}</strong>
            <p>{summary.volatilityDetail}</p>
          </div>
        </div>
      ) : (
        <p className="hint">
          После расчёта здесь появятся возврат, частота выигрышей и характер игры — в процентах и
          простых словах.
        </p>
      )}
    </div>
  )
}

function PublishSection(props: { onPublish: () => void; busy: boolean; canPublish: boolean }) {
  return (
    <div className="section-body">
      <h2>Публикация</h2>
      <p className="hint">
        Сделает проверенную версию доступной в эмуляторе как опубликованную модель.
      </p>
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
      <p className="hint">
        Откроет эмулятор на preview (если ещё не опубликовано) или на опубликованной версии.
      </p>
      <button type="button" disabled={props.busy || !props.canPlay} onClick={props.onPlay}>
        Играть
      </button>
    </div>
  )
}
