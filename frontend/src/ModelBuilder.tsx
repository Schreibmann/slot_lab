import { useEffect, useState } from 'react'
import {
  apiJSON,
  parseAnalysis,
  parseCreatedFromTemplate,
  parseDraft,
  parsePublication,
  parseSnapshot,
  parseTemplates,
  parseValidation,
  parseVersion,
  setToken,
  type AnalysisReport,
  type Draft,
  type Model,
  type Snapshot,
  type Template,
  type ValidationReport,
} from './api'
import { builderToWire, validateBuilderLocal, wireToBuilder } from './builder/mapDefinition'
import { SectionBody } from './builder/sections'
import { StatusRail } from './builder/StatusRail'
import { SECTION_NAV, type BuilderModel, type BuilderSectionId } from './builder/types'

type Workspace = {
  model: Model
  draft: Draft
  snapshot?: Snapshot
  validation?: ValidationReport
  analysis?: AnalysisReport
  versionId?: string
  published: boolean
}

function plainChances(metrics: Record<string, unknown>): string {
  const lines: string[] = []
  const rtp = metrics.theoretical_rtp_scaled ?? metrics.raw_rtp
  const vol = metrics.base_return_coef_of_variation ?? metrics.base_return_std_dev_x
  const hit = metrics.any_base_hit_prob
  if (rtp !== undefined) lines.push(`Возврат игроку: ${String(rtp)}`)
  if (vol !== undefined) lines.push(`Изменчивость: ${String(vol)}`)
  if (hit !== undefined) lines.push(`Как часто бывает выигрыш: ${String(hit)}`)
  if (lines.length === 0) {
    return Object.keys(metrics)
      .sort()
      .map((k) => `${k}: ${JSON.stringify(metrics[k])}`)
      .join('\n')
  }
  return `${lines.join('\n')}\n\n(подробные метрики лаборатории скрыты в блоке «Подробности»)`
}

export function ModelBuilder() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [section, setSection] = useState<BuilderSectionId>('start')
  const [modelName, setModelName] = useState('Моя модель')
  const [gate, setGate] = useState(sessionStorage.getItem('slotlab_gate_token') || '')
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [builder, setBuilder] = useState<BuilderModel | null>(null)
  const [dirty, setDirty] = useState(false)
  const [chancesStale, setChancesStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('Выберите шаблон на вкладке «Старт».')
  const [labOpen, setLabOpen] = useState(false)

  useEffect(() => {
    apiJSON('/api/v1/templates')
      .then((data) => {
        setTemplates(parseTemplates(data))
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  function markEdited(next: BuilderModel) {
    setBuilder(next)
    setDirty(true)
    setChancesStale(Boolean(workspace?.analysis))
    if (workspace?.validation || workspace?.snapshot) {
      setWorkspace({
        ...workspace,
        snapshot: undefined,
        validation: undefined,
        analysis: undefined,
        versionId: undefined,
        published: false,
      })
    }
  }

  async function createFromTemplate(templateId: string) {
    setBusy(true)
    setError('')
    try {
      const created = parseCreatedFromTemplate(
        await apiJSON('/api/v1/models/from-template', {
          method: 'POST',
          body: JSON.stringify({ name: modelName.trim() || 'Моя модель', template_id: templateId }),
        }),
      )
      const draft = parseDraft(await apiJSON(`/api/v1/drafts/${created.draft.id}`))
      setWorkspace({ model: created.model, draft, published: false })
      setBuilder(wireToBuilder(draft.definition))
      setModelName(draft.name || created.model.name)
      setDirty(false)
      setChancesStale(false)
      setSection('name')
      setStatus('Черновик создан. Можно править секции слева.')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function saveDraft(): Promise<boolean> {
    if (!workspace || !builder) return false
    setBusy(true)
    setError('')
    try {
      const definition = builderToWire(builder)
      const draft = parseDraft(
        await apiJSON(`/api/v1/drafts/${workspace.draft.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            expected_revision: workspace.draft.revision,
            name: modelName.trim() || workspace.draft.name,
            definition,
          }),
        }),
      )
      setWorkspace({
        ...workspace,
        draft,
        snapshot: undefined,
        validation: undefined,
        analysis: undefined,
        versionId: undefined,
        published: false,
      })
      setBuilder(wireToBuilder(draft.definition ?? definition))
      setDirty(false)
      setStatus('Черновик сохранён.')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function checkModel() {
    if (!workspace || !builder) return
    if (dirty) {
      const ok = await saveDraft()
      if (!ok) return
    }
    setBusy(true)
    setError('')
    try {
      const snap = parseSnapshot(
        await apiJSON(`/api/v1/drafts/${workspace.draft.id}/snapshots`, { method: 'POST' }),
      )
      const validation = parseValidation(
        await apiJSON(`/api/v1/snapshots/${snap.id}/validate`, { method: 'POST' }),
      )
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              snapshot: snap,
              validation,
              analysis: undefined,
              versionId: undefined,
              published: false,
            }
          : prev,
      )
      setStatus(validation.status === 'PASSED' ? 'Проверка пройдена.' : 'Проверка нашла проблемы.')
      setSection('check')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function analyzeChances() {
    if (!workspace?.snapshot) {
      setError('Сначала пройдите проверку.')
      return
    }
    setBusy(true)
    setError('')
    setStatus(
      workspace.draft.definition && builder?.geometry.visibleRows === 5
        ? 'Считаем шансы для 3×5 — это может занять около минуты…'
        : 'Считаем шансы…',
    )
    try {
      const analysis = parseAnalysis(
        await apiJSON(`/api/v1/snapshots/${workspace.snapshot.id}/analyze`, { method: 'POST' }),
      )
      setWorkspace({ ...workspace, analysis })
      setChancesStale(false)
      setStatus('Шансы посчитаны.')
      setSection('chances')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function publishModel() {
    if (!workspace?.snapshot || !workspace.validation || workspace.validation.status !== 'PASSED') {
      setError('Нужна успешная проверка перед публикацией.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const version = parseVersion(
        await apiJSON(`/api/v1/snapshots/${workspace.snapshot.id}/versions`, {
          method: 'POST',
          body: JSON.stringify({
            validation_id: workspace.validation.id,
            label: modelName.trim() || 'v1',
          }),
        }),
      )
      parsePublication(await apiJSON(`/api/v1/versions/${version.id}/publish`, { method: 'POST' }))
      setWorkspace({ ...workspace, versionId: version.id, published: true })
      setStatus('Модель опубликована и доступна в эмуляторе.')
      setSection('publish')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function playModel() {
    if (!workspace) return
    setBusy(true)
    setError('')
    try {
      if (workspace.published && workspace.versionId) {
        window.location.href = `/?version=${encodeURIComponent(workspace.versionId)}`
        return
      }
      if (!workspace.snapshot) {
        setError('Сначала пройдите проверку — тогда можно играть в preview.')
        return
      }
      window.location.href = `/?snapshot=${encodeURIComponent(workspace.snapshot.id)}`
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const localIssues = builder ? validateBuilderLocal(builder) : []
  const canCheck = Boolean(workspace && builder && localIssues.length === 0)
  const canAnalyze = Boolean(workspace?.snapshot && workspace.validation?.status === 'PASSED')
  const canPlay = Boolean(workspace?.snapshot || (workspace?.published && workspace.versionId))

  return (
    <div className="builder-shell">
      <header className="builder-header">
        <div>
          <p className="brand">SLOT LAB</p>
          <h1>Конструктор модели</h1>
          <p className="lead">Соберите математику кнопками и превью — без JSON.</p>
        </div>
        <div className="builder-header__tools">
          <label className="token-field">
            Ключ лаборатории
            <input
              type="password"
              value={gate}
              onChange={(ev) => {
                setGate(ev.target.value)
                setToken(ev.target.value)
              }}
              placeholder="если сервер с -gate-token"
              autoComplete="off"
            />
          </label>
          <p className="nav-links">
            <a href="/">Эмулятор</a>
            <span aria-hidden="true">·</span>
            <a href="/builder/">Конструктор</a>
          </p>
        </div>
      </header>

      <div className="builder-layout">
        <nav className="section-nav" aria-label="Секции конструктора">
          {SECTION_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={section === item.id ? 'nav-item on' : 'nav-item'}
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <main className="builder-main">
          {builder && section !== 'start' ? (
            <SectionBody
              section={section}
              model={builder}
              onChange={markEdited}
              modelName={modelName}
              onNameChange={(name) => {
                setModelName(name)
                setDirty(true)
              }}
              templates={templates}
              onCreateFromTemplate={(id) => void createFromTemplate(id)}
              localIssues={localIssues}
              validationMessages={workspace?.validation?.messages || []}
              validationStatus={workspace?.validation?.status || ''}
              analysisText={workspace?.analysis ? plainChances(workspace.analysis.metrics || {}) : ''}
              onSave={() => void saveDraft()}
              onCheck={() => void checkModel()}
              onAnalyze={() => void analyzeChances()}
              onPublish={() => void publishModel()}
              onPlay={() => void playModel()}
              busy={busy}
              canCheck={canCheck}
              canAnalyze={canAnalyze}
              canPublish={Boolean(workspace?.validation?.status === 'PASSED' && !dirty)}
              canPlay={canPlay}
              analyzeHint={
                builder.geometry.visibleRows === 5
                  ? 'Точный расчёт для 3×5 может занять около минуты. Не закрывайте вкладку.'
                  : 'Точный расчёт по всем комбинациям остановок барабанов.'
              }
            />
          ) : (
            <SectionBody
              section="start"
              model={
                builder || {
                  schemaVersion: '1',
                  profileId: '',
                  geometry: { reelCount: 3, visibleRows: 3 },
                  mode: 'PAYLINES',
                  symbols: [],
                  stripCounts: [{}, {}, {}],
                  lines: [],
                  paytable: {},
                  scatterTiers: [],
                  freeSpinStandardMult: 2,
                  allowScatterRetrigger: false,
                  payoutScale: { num: 1, den: 1 },
                  capabilities: [],
                }
              }
              onChange={markEdited}
              modelName={modelName}
              onNameChange={setModelName}
              templates={templates}
              onCreateFromTemplate={(id) => void createFromTemplate(id)}
              localIssues={[]}
              validationMessages={[]}
              validationStatus=""
              analysisText=""
              onSave={() => void saveDraft()}
              onCheck={() => void checkModel()}
              onAnalyze={() => void analyzeChances()}
              onPublish={() => void publishModel()}
              onPlay={() => void playModel()}
              busy={busy}
              canCheck={false}
              canAnalyze={false}
              canPublish={false}
              canPlay={false}
              analyzeHint=""
            />
          )}

          <div className="flow-actions">
            <button type="button" disabled={busy || !workspace || !builder} onClick={() => void saveDraft()}>
              Сохранить
            </button>
            <button type="button" disabled={busy || !canCheck} onClick={() => void checkModel()}>
              Проверить
            </button>
            <button type="button" disabled={busy || !canAnalyze} onClick={() => void analyzeChances()}>
              Посчитать шансы
            </button>
            <button
              type="button"
              disabled={busy || workspace?.validation?.status !== 'PASSED' || dirty}
              onClick={() => void publishModel()}
            >
              Опубликовать
            </button>
            <button type="button" disabled={busy || !canPlay} onClick={() => void playModel()}>
              Играть
            </button>
          </div>

          <details className="lab-details" open={labOpen} onToggle={(e) => setLabOpen(e.currentTarget.open)}>
            <summary>Подробности для лаборатории</summary>
            <pre>
              {[
                `model: ${workspace?.model.id || '—'}`,
                `draft: ${workspace?.draft.id || '—'} rev ${workspace?.draft.revision ?? '—'}`,
                `snapshot: ${workspace?.snapshot?.id || '—'}`,
                `hash: ${workspace?.snapshot?.content_hash || '—'}`,
                `validation: ${workspace?.validation?.id || '—'} (${workspace?.validation?.status || '—'})`,
                `analysis: ${workspace?.analysis?.id || '—'}`,
                `algorithm: ${workspace?.analysis?.algorithm || '—'}`,
                `version: ${workspace?.versionId || '—'}`,
              ].join('\n')}
            </pre>
          </details>

          {error ? <p className="error">{error}</p> : null}
        </main>

        <StatusRail
          modelName={modelName}
          hasWorkspace={Boolean(workspace)}
          dirty={dirty}
          checkStatus={workspace?.validation?.status || ''}
          chancesReady={Boolean(workspace?.analysis)}
          chancesStale={chancesStale}
          published={Boolean(workspace?.published)}
          busy={busy}
          statusText={status}
        />
      </div>
    </div>
  )
}
