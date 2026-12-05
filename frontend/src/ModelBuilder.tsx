import { useEffect, useState } from 'react'
import {
  apiJSON,
  parseAnalysis,
  parseCompare,
  parseCreatedFromTemplate,
  parseDraft,
  parseSnapshot,
  parseTemplates,
  parseValidation,
  setToken,
  type AnalysisReport,
  type CompareResult,
  type Draft,
  type Model,
  type Snapshot,
  type Template,
  type ValidationReport,
} from './api'

type Workspace = {
  model: Model
  draft: Draft
  snapshot?: Snapshot
  validation?: ValidationReport
  analysis?: AnalysisReport
}

function formatMetrics(metrics: Record<string, unknown>): string {
  return Object.keys(metrics)
    .sort()
    .map((k) => `${k}: ${JSON.stringify(metrics[k])}`)
    .join('\n')
}

export function ModelBuilder() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [templateId, setTemplateId] = useState('')
  const [modelName, setModelName] = useState('Builder draft')
  const [gate, setGate] = useState(sessionStorage.getItem('slotlab_gate_token') || '')
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [definitionText, setDefinitionText] = useState('')
  const [leftId, setLeftId] = useState('')
  const [rightId, setRightId] = useState('')
  const [compare, setCompare] = useState<CompareResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('Выберите шаблон и создайте модель.')

  useEffect(() => {
    apiJSON('/api/v1/templates')
      .then((data) => {
        const items = parseTemplates(data)
        setTemplates(items)
        const preferred = items.find((t) => t.id.includes('3x3'))
        setTemplateId(preferred ? preferred.id : items[0]?.id || '')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  async function createFromTemplate() {
    setBusy(true)
    setError('')
    try {
      const created = parseCreatedFromTemplate(
        await apiJSON('/api/v1/models/from-template', {
          method: 'POST',
          body: JSON.stringify({ name: modelName.trim() || 'Builder draft', template_id: templateId }),
        }),
      )
      const draft = parseDraft(await apiJSON(`/api/v1/drafts/${created.draft.id}`))
      setWorkspace({ model: created.model, draft })
      setDefinitionText(JSON.stringify(draft.definition ?? {}, null, 2))
      setStatus(`Модель ${created.model.id} · draft rev ${draft.revision}`)
      setCompare(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function saveDraft() {
    if (!workspace) return
    setBusy(true)
    setError('')
    try {
      let definition: unknown = {}
      try {
        definition = JSON.parse(definitionText)
      } catch {
        throw new Error('definition JSON невалиден')
      }
      const draft = parseDraft(
        await apiJSON(`/api/v1/drafts/${workspace.draft.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            expected_revision: workspace.draft.revision,
            name: workspace.draft.name,
            definition,
          }),
        }),
      )
      setWorkspace({ ...workspace, draft, snapshot: undefined, validation: undefined, analysis: undefined })
      setDefinitionText(JSON.stringify(draft.definition ?? definition, null, 2))
      setStatus(`Draft сохранён · rev ${draft.revision}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function snapshotAndValidate() {
    if (!workspace) return
    setBusy(true)
    setError('')
    try {
      const snap = parseSnapshot(
        await apiJSON(`/api/v1/drafts/${workspace.draft.id}/snapshots`, { method: 'POST' }),
      )
      const validation = parseValidation(
        await apiJSON(`/api/v1/snapshots/${snap.id}/validate`, { method: 'POST' }),
      )
      setWorkspace({ ...workspace, snapshot: snap, validation, analysis: undefined })
      setStatus(`Snapshot ${snap.id} · validation ${validation.status}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function analyze() {
    if (!workspace?.snapshot) return
    setBusy(true)
    setError('')
    try {
      const analysis = parseAnalysis(
        await apiJSON(`/api/v1/snapshots/${workspace.snapshot.id}/analyze`, { method: 'POST' }),
      )
      setWorkspace({ ...workspace, analysis })
      if (!leftId) setLeftId(analysis.id)
      else if (!rightId) setRightId(analysis.id)
      setStatus(`Analysis ${analysis.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function runCompare() {
    setBusy(true)
    setError('')
    try {
      const out = parseCompare(
        await apiJSON('/api/v1/analysis/compare', {
          method: 'POST',
          body: JSON.stringify({ left_id: leftId.trim(), right_id: rightId.trim() }),
        }),
      )
      setCompare(out)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="builder">
      <header className="builder-header">
        <p className="brand">SLOT LAB</p>
        <h1>Model Builder</h1>
        <p className="lead">Черновики, snapshot, validation, exact analysis и сравнение отчётов.</p>
        <p className="nav-links">
          <a href="/">Эмулятор (static)</a>
          <span aria-hidden="true">·</span>
          <a href="/builder/">Builder</a>
        </p>
      </header>

      <section className="panel">
        <label>
          Lab token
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
        <label>
          Шаблон
          <select value={templateId} onChange={(ev) => setTemplateId(ev.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} — {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Имя модели
          <input value={modelName} onChange={(ev) => setModelName(ev.target.value)} />
        </label>
        <button type="button" disabled={busy || !templateId} onClick={() => void createFromTemplate()}>
          Создать из шаблона
        </button>
      </section>

      <section className="panel hud">
        <div>
          <span>Model</span>
          <code>{workspace?.model.id || '—'}</code>
        </div>
        <div>
          <span>Draft</span>
          <code>{workspace?.draft.id || '—'}</code>
        </div>
        <div>
          <span>Revision</span>
          <strong>{workspace ? workspace.draft.revision : '—'}</strong>
        </div>
        <div>
          <span>Snapshot</span>
          <code>{workspace?.snapshot?.id || '—'}</code>
        </div>
        <div>
          <span>Validation</span>
          <strong>{workspace?.validation?.status || '—'}</strong>
        </div>
        <div>
          <span>Analysis</span>
          <code>{workspace?.analysis?.id || '—'}</code>
        </div>
      </section>

      <section className="panel actions">
        <button type="button" disabled={busy || !workspace} onClick={() => void saveDraft()}>
          Save draft
        </button>
        <button type="button" disabled={busy || !workspace} onClick={() => void snapshotAndValidate()}>
          Snapshot + validate
        </button>
        <button type="button" disabled={busy || !workspace?.snapshot} onClick={() => void analyze()}>
          Exact analyze
        </button>
      </section>

      <section className="panel">
        <h2>Definition JSON</h2>
        <textarea
          value={definitionText}
          onChange={(ev) => setDefinitionText(ev.target.value)}
          spellCheck={false}
          rows={18}
          placeholder="Создайте модель — появится декларативное определение"
        />
      </section>

      <section className="panel">
        <h2>Статус</h2>
        <pre>{status}</pre>
        {workspace?.analysis ? (
          <pre className="metrics">{formatMetrics(workspace.analysis.metrics || {})}</pre>
        ) : null}
      </section>

      <section className="panel compare">
        <label>
          Left report
          <input value={leftId} onChange={(ev) => setLeftId(ev.target.value)} />
        </label>
        <label>
          Right report
          <input value={rightId} onChange={(ev) => setRightId(ev.target.value)} />
        </label>
        <button type="button" disabled={busy || !leftId || !rightId} onClick={() => void runCompare()}>
          Compare
        </button>
      </section>

      {compare ? (
        <section className="panel">
          <h2>Сравнение</h2>
          <pre>
            {`same_model=${compare.same_model} same_hash=${compare.same_content_hash}\n` +
              Object.keys(compare.deltas || {})
                .sort()
                .map((k) => `${k}: ${compare.deltas[k]}`)
                .join('\n')}
          </pre>
        </section>
      ) : null}

      {error ? <p className="error">{error}</p> : null}
    </div>
  )
}
