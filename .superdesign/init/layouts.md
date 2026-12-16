# Shared layouts

There is no shared AppShell/NavBar component. Each page inlines its own header. App routing waits on OfflineProvider.

### `frontend/src/App.tsx`

```tsx
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ModelBuilder } from './ModelBuilder'
import { OfflineProvider, useOfflineMode } from './play/offline/OfflineContext'
import './App.css'

const PlayPage = lazy(() => import('./play/PlayPage'))

function AppRoutes() {
  const { ready } = useOfflineMode()

  if (!ready) {
    return <p className="play-loading">Проверка связи с сервером…</p>
  }

  return (
    <Routes>
      <Route path="/builder/*" element={<ModelBuilder />} />
      <Route
        path="/play/*"
        element={
          <Suspense fallback={<p className="play-loading">Загрузка эмулятора…</p>}>
            <PlayPage />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/play/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <OfflineProvider>
        <AppRoutes />
      </OfflineProvider>
    </BrowserRouter>
  )
}

```

### `frontend/src/main.tsx`

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

```

### `frontend/src/play/offline/OfflineContext.tsx`

```tsx
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { probeServer } from './connectivity'
import { LocalEmulator } from './localEmulator'

const POLL_MS = 4000

type OfflineContextValue = {
  /** True once the first connectivity probe finished. */
  ready: boolean
  /** True when the lab API is unreachable — local emulator and local builder. */
  offline: boolean
  emulator: LocalEmulator
}

const OfflineContext = createContext<OfflineContextValue | null>(null)

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [offline, setOffline] = useState(false)
  const emulator = useMemo(() => new LocalEmulator(), [])

  useEffect(() => {
    let cancelled = false
    let timer = 0

    const tick = async () => {
      const ok = await probeServer()
      if (cancelled) return
      setOffline(!ok)
      setReady(true)
      timer = window.setTimeout(() => {
        void tick()
      }, POLL_MS)
    }

    void tick()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  const value = useMemo(() => ({ ready, offline, emulator }), [ready, offline, emulator])
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
}

export function useOfflineMode(): OfflineContextValue {
  const ctx = useContext(OfflineContext)
  if (!ctx) throw new Error('useOfflineMode requires OfflineProvider')
  return ctx
}

```

### `frontend/index.html`

```html
<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>SLOT LAB</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>

```

### `frontend/src/ModelBuilder.tsx`

```tsx
export { ModelBuilderPage as ModelBuilder } from './builder/flow/ModelBuilderPage'

```


## Builder header (inline in page)

The builder header is rendered inside `frontend/src/builder/flow/ModelBuilderPage.tsx` (full page dump lives in that file; header starts at the returned JSX). Header markup:

```tsx
    <div className="builder-shell builder-shell--flow">
      <header className="builder-header">
        <div>
          <p className="brand">SLOT LAB</p>
          <h1>Конструктор модели</h1>
          <p className="lead">Граф собирает декларативную модель. Математику считает существующее ядро.</p>
        </div>
        <div className="builder-header__tools">
          {!offline ? (
            <label className="token-field">
              Ключ лаборатории
              <input type="password" value={gate} onChange={...} />
            </label>
          ) : (
            <p className="play-offline-badge">Локальный конструктор · без серверной публикации</p>
          )}
          <p className="nav-links">
            <a href="/play/">Эмулятор</a>
            <span aria-hidden="true">·</span>
            <a href="/builder/">Конструктор</a>
          </p>
        </div>
      </header>
```

## Play header (inline in page)

Play header is in `frontend/src/play/PlayPage.tsx`. Brand and H1 hide in offline mode. Nav includes Math Lab only when online.

## Full builder page source (header + workspace)

### `frontend/src/builder/flow/ModelBuilderPage.tsx`

```tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEdgesState, useNodesState, type Connection, type Edge, type Node } from '@xyflow/react'
import { setToken, type Snapshot, type Template, type ValidationReport } from '../../api'
import { useOfflineMode } from '../../play/offline/OfflineContext'
import { StatusRail } from '../StatusRail'
import { createModelBuilderService } from '../application/create-model-builder-service'
import type { SaveState, WorkspaceDraft } from '../application/model-builder-service'
import { applyBuilderModelToGraph, builderModelFromGraph, definitionFromGraphPartial } from '../graph/builder-model-from-graph'
import { localDraftStore } from '../infrastructure/local-draft-store'
import { latestOfflineDraft } from '../infrastructure/offline-model-builder-adapter'
import type { BuilderDiagnostic } from '../graph/diagnostics'
import { applyFlowPositions, documentToFlow, type BuilderNodeData } from '../graph/graph-document-mapper'
import { BUILDER_VERSION, cloneGraphDocument, type BuilderGraphDocument, type BuilderNodeType } from '../graph/graph-schema'
import { NODE_REGISTRY } from '../graph/node-registry'
import { checkConnection } from '../graph/graph-validator'
import { formatPercent, parseMetricNumber } from '../formatMetrics'
import { AnalysisPanel } from './AnalysisPanel'
import { DiagnosticsPanel } from './DiagnosticsPanel'
import { ModelBuilderCanvas } from './ModelBuilderCanvas'
import { ModelBuilderToolbar } from './ModelBuilderToolbar'
import { NodeInspector } from './NodeInspector'
import { NodePalette } from './NodePalette'

function newNodeId(type: BuilderNodeType): string {
  return `${type.replace('.', '-')}-${Date.now().toString(36)}`
}

function isRecordDefinition(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function ModelBuilderPage() {
  const { offline } = useOfflineMode()
  const service = useMemo(() => createModelBuilderService(offline), [offline])
  const [templates, setTemplates] = useState<Template[]>([])
  const [workspace, setWorkspace] = useState<WorkspaceDraft | null>(null)
  const [graph, setGraph] = useState<BuilderGraphDocument | null>(null)
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<BuilderNodeData>>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [diagnostics, setDiagnostics] = useState<BuilderDiagnostic[]>([])
  const [saveState, setSaveState] = useState<SaveState>('CLEAN')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('Выберите шаблон.')
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [validation, setValidation] = useState<ValidationReport | null>(null)
  const [versionId, setVersionId] = useState('')
  const [published, setPublished] = useState(false)
  const [theoretical, setTheoretical] = useState('UNAVAILABLE')
  const [empirical, setEmpirical] = useState('—')
  const [analysisNote, setAnalysisNote] = useState(
    offline ? 'Точный анализ в офлайне недоступен.' : 'Точный анализ выполняется сервером после проверки снимка.',
  )
  const [connectionError, setConnectionError] = useState('')
  const [gate, setGate] = useState(() => sessionStorage.getItem('slotlab_gate_token') || '')
  const history = useRef<BuilderGraphDocument[]>([])
  const future = useRef<BuilderGraphDocument[]>([])
  const compileTimer = useRef<number>(0)

  const model = graph ? builderModelFromGraph(graph) : null
  const selectedType = graph?.nodes.find((n) => n.id === selectedId)?.type ?? null

  const syncFlow = useCallback((doc: BuilderGraphDocument) => {
    const flow = documentToFlow(doc)
    setNodes(flow.nodes)
    setEdges(flow.edges)
  }, [setEdges, setNodes])

  const pushHistory = useCallback((doc: BuilderGraphDocument) => {
    history.current.push(cloneGraphDocument(doc))
    if (history.current.length > 50) history.current.shift()
    future.current = []
  }, [])

  const commitGraph = useCallback(
    (next: BuilderGraphDocument, semantic: boolean) => {
      if (graph) pushHistory(graph)
      setGraph(next)
      syncFlow(next)
      setSaveState('DIRTY')
      setSnapshot(null)
      setValidation(null)
      setVersionId('')
      setPublished(false)
      if (semantic) {
        window.clearTimeout(compileTimer.current)
        compileTimer.current = window.setTimeout(() => {
          void service.compile(next).then((result) => setDiagnostics(result.diagnostics))
        }, 250)
      }
    },
    [graph, pushHistory, service, syncFlow],
  )

  const openWorkspace = useCallback(
    (created: WorkspaceDraft, statusText: string) => {
      setWorkspace(created)
      setGraph(created.graph)
      syncFlow(created.graph)
      setSaveState('SAVED')
      setStatus(statusText)
      localDraftStore.rememberLastDraft(created.draft.id)
    },
    [syncFlow],
  )

  useEffect(() => {
    let cancelled = false
    void service
      .listTemplates()
      .then(async (items) => {
        if (cancelled) return
        setTemplates(items)
        const lastId = localDraftStore.lastDraftId()
        if (lastId) {
          try {
            const restored = await service.loadDraft(lastId)
            if (!cancelled) openWorkspace(restored, 'Черновик восстановлен.')
            return
          } catch {
            /* keep template picker */
          }
        }
        if (offline) {
          const latest = latestOfflineDraft()
          if (latest && !cancelled) openWorkspace(latest, 'Локальный черновик восстановлен.')
        }
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [offline, openWorkspace, service, syncFlow])

  async function createFromTemplate(templateId: string) {
    setBusy(true)
    setError('')
    try {
      const created = await service.createFromTemplate('Моя модель', templateId)
      openWorkspace(created, created.provenance === 'local' ? 'Локальный черновик создан.' : 'Серверный черновик создан.')
      if (created.provenance === 'api' && isRecordDefinition(created.draft.definition)) {
        const compiled = await service.compile(created.graph)
        const saved = await service.saveDraft({
          draftId: created.draft.id,
          expectedRevision: created.draft.revision,
          name: created.graph.metadata.name,
          graph: created.graph,
          definition: compiled.modelDefinition ?? created.draft.definition,
          semanticHash: compiled.semanticHash ?? null,
        })
        setWorkspace({ ...created, draft: saved })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function saveDraft() {
    if (!workspace || !graph) return
    setSaveState('SAVING')
    setBusy(true)
    try {
      const compiled = await service.compile(graph)
      const previous = isRecordDefinition(workspace.draft.definition) ? workspace.draft.definition : definitionFromGraphPartial(graph)
      const draft = await service.saveDraft({
        draftId: workspace.draft.id,
        expectedRevision: workspace.draft.revision,
        name: graph.metadata.name,
        graph,
        definition: compiled.modelDefinition ?? previous,
        semanticHash: compiled.semanticHash ?? null,
      })
      setWorkspace({ ...workspace, draft })
      localDraftStore.rememberLastDraft(draft.id)
      setSaveState('SAVED')
      setStatus('Черновик сохранён.')
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setSaveState(/conflict|ревиз/i.test(message) ? 'CONFLICT' : 'SAVE_ERROR')
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  async function compileNow() {
    if (!graph) return
    const result = await service.compile(graph)
    setDiagnostics(result.diagnostics)
    setStatus(result.ok ? `Скомпилировано. Hash ${result.semanticHash}` : 'Компиляция не удалась.')
  }

  async function validateNow() {
    if (!workspace || !graph) return
    setBusy(true)
    try {
      if (saveState === 'DIRTY') await saveDraft()
      const snap = await service.createSnapshot(workspace.draft.id)
      const report = await service.validateSnapshot(snap.id)
      setSnapshot(snap)
      setValidation(report)
      setStatus(report.status === 'PASSED' ? 'Проверка пройдена.' : 'Проверка нашла проблемы.')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function analyzeNow() {
    if (!snapshot) {
      setError('Сначала выполните проверку.')
      return
    }
    const result = await service.analyzeSnapshot(snapshot.id)
    if ('unavailable' in result) {
      setTheoretical('UNAVAILABLE')
      setAnalysisNote(result.reason)
      return
    }
    const rtp = parseMetricNumber(result.metrics.theoretical_rtp_scaled ?? result.metrics.raw_rtp)
    setTheoretical(rtp === null ? 'THEORETICAL_EXACT' : formatPercent(rtp))
    setAnalysisNote(`${result.evidence_class} · ${result.algorithm}`)
  }

  async function monteCarloNow() {
    if (!graph) return
    const compiled = await service.compile(graph)
    if (!compiled.ok || !compiled.modelDefinition) {
      setError('Сначала скомпилируйте модель.')
      return
    }
    const result = await service.runMonteCarlo({
      definition: compiled.modelDefinition,
      seed: 1,
      rounds: 500,
      versionId: versionId || undefined,
    })
    if ('unavailable' in result) {
      setEmpirical('UNAVAILABLE')
      setError(result.reason)
      return
    }
    setEmpirical(`${formatPercent(result.meanReturn)} · seed ${result.seed} · ${result.rounds} раундов`)
  }

  async function publishNow() {
    if (!snapshot || !validation || validation.status !== 'PASSED') {
      setError('Нужна успешная проверка перед публикацией.')
      return
    }
    setBusy(true)
    try {
      const version = await service.createVersion(snapshot.id, validation.id, graph?.metadata.name || 'v1')
      await service.publishVersion(version.id)
      setVersionId(version.id)
      setPublished(true)
      setStatus(service.provenance === 'local' ? 'Локальная demo-публикация создана.' : 'Модель опубликована.')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function playNow() {
    if (published && versionId) {
      window.location.href = `/play/?version=${encodeURIComponent(versionId)}`
      return
    }
    if (snapshot) {
      if (offline && model?.geometry.visibleRows === 3) {
        setError('Офлайн-превью 3 reels × 3 rows недоступно: TS-зеркало поддерживает только 3×5.')
        return
      }
      window.location.href = `/play/?snapshot=${encodeURIComponent(snapshot.id)}`
      return
    }
    setError('Сначала проверка или публикация.')
  }

  function addNode(type: BuilderNodeType) {
    if (!graph) return
    const next = cloneGraphDocument(graph)
    next.nodes.push({
      id: newNodeId(type),
      type,
      position: { x: 120 + next.nodes.length * 24, y: 80 + next.nodes.length * 18 },
      config: { ...NODE_REGISTRY[type].defaultConfig },
    })
    commitGraph(next, true)
  }

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!graph || !connection.source || !connection.target || !connection.sourceHandle || !connection.targetHandle) return
      const check = checkConnection(graph, connection.source, connection.sourceHandle, connection.target, connection.targetHandle)
      if (!check.ok) {
        setConnectionError(check.reason ?? 'Соединение отклонено.')
        return
      }
      setConnectionError('')
      const next = cloneGraphDocument(graph)
      next.edges.push({
        id: `e-${Date.now().toString(36)}`,
        source: connection.source,
        sourceHandle: connection.sourceHandle,
        target: connection.target,
        targetHandle: connection.targetHandle,
      })
      commitGraph(next, true)
    },
    [commitGraph, graph],
  )

  const onNodesChangeWrapped: typeof onNodesChange = (changes) => {
    onNodesChange(changes)
    let moved = false
    const removed: string[] = []
    for (const change of changes) {
      if (change.type === 'position' && change.dragging === false) moved = true
      if (change.type === 'remove') removed.push(change.id)
    }
    if ((moved || removed.length > 0) && graph) {
      const positioned = nodes.map((node) => {
        for (const change of changes.getForNode(node.id)) {
          if (change.type === 'position' && change.position) {
            return { ...node, position: change.position }
          }
        }
        return node
      })
      let next = applyFlowPositions(graph, positioned)
      if (removed.length > 0) {
        next = cloneGraphDocument(next)
        next.nodes = next.nodes.filter((n) => !removed.includes(n.id))
        next.edges = next.edges.filter((e) => !removed.includes(e.source) && !removed.includes(e.target))
        pushHistory(graph)
      } else if (moved) {
        pushHistory(graph)
      }
      setGraph(next)
      setSaveState('DIRTY')
    }
  }

  const onEdgesChangeWrapped: typeof onEdgesChange = (changes) => {
    onEdgesChange(changes)
    const removed: string[] = []
    for (const change of changes) {
      if (change.type === 'remove') removed.push(change.id)
    }
    if (removed.length > 0 && graph) {
      const next = cloneGraphDocument(graph)
      next.edges = next.edges.filter((e) => !removed.includes(e.id))
      pushHistory(graph)
      setGraph(next)
      setSaveState('DIRTY')
    }
  }

  const duplicateSelected = useCallback(() => {
    if (!graph || !selectedId) return
    const source = graph.nodes.find((n) => n.id === selectedId)
    if (!source) return
    if (NODE_REGISTRY[source.type].unique) {
      setError('Этот тип узла может встречаться в графе только один раз.')
      return
    }
    const next = cloneGraphDocument(graph)
    next.nodes.push({
      id: newNodeId(source.type),
      type: source.type,
      position: { x: source.position.x + 40, y: source.position.y + 40 },
      config: structuredClone(source.config),
      ui: source.ui ? { ...source.ui } : undefined,
    })
    commitGraph(next, true)
  }, [commitGraph, graph, selectedId])

  const undo = useCallback(() => {
    const prev = history.current.pop()
    if (!prev || !graph) return
    future.current.push(cloneGraphDocument(graph))
    setGraph(prev)
    syncFlow(prev)
  }, [graph, syncFlow])

  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next || !graph) return
    history.current.push(cloneGraphDocument(graph))
    setGraph(next)
    syncFlow(next)
  }, [graph, syncFlow])

  async function exportDoc() {
    if (!workspace) return
    const payload = await service.exportDocument(workspace.draft.id)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'slotlab-builder-graph.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  function importDoc() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json'
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return
      void file.text().then(async (text) => {
        const parsed: unknown = JSON.parse(text)
        const created = await service.importDocument(parsed, 'Импортированная модель')
        openWorkspace(created, 'Импорт создал новый черновик.')
      })
    }
    input.click()
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input, select, textarea')) return
      if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
        event.preventDefault()
        undo()
      }
      if ((event.ctrlKey || event.metaKey) && (event.key === 'y' || (event.shiftKey && event.key === 'Z'))) {
        event.preventDefault()
        redo()
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'd') {
        event.preventDefault()
        duplicateSelected()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [duplicateSelected, graph, redo, undo])

  return (
    <div className="builder-shell builder-shell--flow">
      <header className="builder-header">
        <div>
          <p className="brand">SLOT LAB</p>
          <h1>Конструктор модели</h1>
          <p className="lead">Граф собирает декларативную модель. Математику считает существующее ядро.</p>
        </div>
        <div className="builder-header__tools">
          {!offline ? (
            <label className="token-field">
              Ключ лаборатории
              <input
                type="password"
                value={gate}
                onChange={(ev) => {
                  setGate(ev.target.value)
                  setToken(ev.target.value)
                }}
              />
            </label>
          ) : (
            <p className="play-offline-badge">Локальный конструктор · без серверной публикации</p>
          )}
          <p className="nav-links">
            <a href="/play/">Эмулятор</a>
            <span aria-hidden="true">·</span>
            <a href="/builder/">Конструктор</a>
          </p>
        </div>
      </header>

      {!workspace || !graph || !model ? (
        <div className="template-grid">
          {templates.map((item) => (
            <button key={item.id} type="button" className="template-card" disabled={busy} onClick={() => void createFromTemplate(item.id)}>
              <strong>{item.label}</strong>
              <span>{item.mode || 'шаблон'}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <ModelBuilderToolbar
            dirty={saveState === 'DIRTY'}
            saveState={saveState}
            provenance={service.provenance}
            busy={busy}
            canCompile
            onSave={() => void saveDraft()}
            onCompile={() => void compileNow()}
            onValidate={() => void validateNow()}
            onAnalyze={() => void analyzeNow()}
            onMonteCarlo={() => void monteCarloNow()}
            onPublish={() => void publishNow()}
            onPlay={playNow}
            onUndo={undo}
            onRedo={redo}
            onDuplicate={duplicateSelected}
            onExport={() => void exportDoc()}
            onImport={importDoc}
          />
          <div className="flow-layout">
            <NodePalette onAdd={addNode} />
            <ModelBuilderCanvas
              document={graph}
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChangeWrapped}
              onEdgesChange={onEdgesChangeWrapped}
              onConnect={onConnect}
              onNodeSelect={setSelectedId}
              connectionError={connectionError}
            />
            <NodeInspector
              nodeType={selectedType}
              model={model}
              modelName={graph.metadata.name}
              onModelChange={(nextModel) => commitGraph(applyBuilderModelToGraph(graph, nextModel, model), true)}
              onNameChange={(name) => {
                const next = cloneGraphDocument(graph)
                next.metadata.name = name
                commitGraph(next, false)
              }}
            />
          </div>
          <DiagnosticsPanel diagnostics={diagnostics} onFocus={(id) => id && setSelectedId(id)} />
          <AnalysisPanel
            targetRtp="96% TARGET"
            theoretical={theoretical}
            empirical={empirical}
            analysisNote={analysisNote}
          />
        </>
      )}

      <StatusRail
        modelName={graph?.metadata.name || ''}
        hasWorkspace={Boolean(workspace)}
        dirty={saveState === 'DIRTY'}
        checkStatus={validation?.status || ''}
        chancesReady={theoretical !== 'UNAVAILABLE' && theoretical !== '—'}
        chancesStale={false}
        published={published}
        busy={busy}
        statusText={status}
      />
      {error ? <p className="error">{error}</p> : null}
      <p className="hint">Версия конструктора {BUILDER_VERSION}</p>
    </div>
  )
}

```


## Full play page source (header + workspace)

### `frontend/src/play/PlayPage.tsx`

```tsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiJSON, setToken } from '../api'
import {
  field,
  formatVC,
  parseCatalog,
  parseLedger,
  parsePresentation,
  parseRound,
  parseRounds,
  parseSession,
  winTier,
  type CatalogItem,
  type LedgerItem,
  type Presentation,
  type RoundData,
  type SessionInfo,
} from './presentation'
import type { SlotStage } from './engine/SlotStage'
import { usePrefersReducedMotion, useSlotStage } from './useSlotStage'
import { ControlBar } from './ui/ControlBar'
import { HudPanel } from './ui/HudPanel'
import { StatsPanels } from './ui/StatsPanels'
import { useOfflineMode } from './offline/OfflineContext'
import { offlineCatalog } from './offline/localEmulator'
import './play.css'

type Stops = [number, number, number]
type Source = CatalogItem['source']

const MIN_SPIN_MS = 700
const MIN_SPIN_TURBO_MS = 520

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Waits up to `ms`, returning early once `stop()` turns true. */
async function sleepUnless(ms: number, stop: () => boolean): Promise<void> {
  const end = performance.now() + ms
  while (performance.now() < end) {
    if (stop()) return
    await sleep(Math.min(50, end - performance.now()))
  }
}

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function humanError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (/insufficient/i.test(msg)) return 'Недостаточно средств для ставки. Начните новую сессию.'
  if (/unauthorized|forbidden|token/i.test(msg)) return 'Нужен ключ лаборатории (поле справа вверху).'
  if (/not found/i.test(msg)) return 'Модель или сессия не найдена.'
  if (/3 reels × 3 rows/i.test(msg)) return msg
  return msg
}

function randomStops(p: Presentation): Stops {
  const pick = (col: number) => Math.floor(Math.random() * Math.max(1, p.strips[col]?.length ?? 1))
  return [pick(0), pick(1), pick(2)]
}

function itemKey(source: Source, id: string): string {
  return `${source}:${id}`
}

export default function PlayPage() {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const { stage, error: stageError } = useSlotStage(hostRef)
  const reducedMotion = usePrefersReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const { offline, emulator } = useOfflineMode()

  const [gate, setGate] = useState(() => sessionStorage.getItem('slotlab_gate_token') || '')
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [selected, setSelected] = useState('')
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [presentation, setPresentation] = useState<Presentation | null>(null)
  const [readyFor, setReadyFor] = useState<{ stage: SlotStage; presentation: Presentation } | null>(null)
  const stageReady = readyFor !== null && readyFor.stage === stage && readyFor.presentation === presentation
  const [rounds, setRounds] = useState<RoundData[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [selectedRoundId, setSelectedRoundId] = useState('')
  const [shownBalance, setShownBalance] = useState(0)
  const [lastWin, setLastWin] = useState(0)
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false)
  const [auto, setAuto] = useState(false)
  const [turbo, setTurbo] = useState(false)
  const [error, setError] = useState('')
  const [announce, setAnnounce] = useState('')
  const [statsOpen, setStatsOpen] = useState(false)

  const sessionRef = useRef<SessionInfo | null>(null)
  const stageRef = useRef<SlotStage | null>(null)
  const busyRef = useRef(false)
  const autoRef = useRef(false)
  const turboRef = useRef(false)
  const offlineRef = useRef(offline)
  const stopsRef = useRef<Stops>([0, 0, 0])
  const spinRef = useRef<() => void>(() => {})
  const deepLinkDone = useRef(false)

  useLayoutEffect(() => {
    offlineRef.current = offline
  }, [offline])

  useLayoutEffect(() => {
    stageRef.current = stageReady ? stage : null
    sessionRef.current = session
    turboRef.current = turbo
  }, [stage, stageReady, session, turbo])

  const setAutoBoth = useCallback((value: boolean) => {
    autoRef.current = value
    setAuto(value)
  }, [])

  const setBusyBoth = (value: boolean) => {
    busyRef.current = value
    setBusy(value)
  }

  useEffect(() => {
    let cancelled = false
    if (offline) {
      const items = offlineCatalog()
      setCatalog(items)
      setSelected((cur) => cur || (items[0] ? itemKey(items[0].source, items[0].id) : ''))
      return
    }
    Promise.allSettled([apiJSON('/api/v1/catalog'), apiJSON('/api/v1/preview-snapshots')]).then(([pub, prev]) => {
      if (cancelled) return
      const items = parseCatalog(
        pub.status === 'fulfilled' ? pub.value : null,
        prev.status === 'fulfilled' ? prev.value : null,
      )
      setCatalog(items)
      setSelected((cur) => cur || (items[0] ? itemKey(items[0].source, items[0].id) : ''))
    })
    return () => {
      cancelled = true
    }
  }, [gate, offline])

  useEffect(() => {
    if (offline) setTurbo(false)
  }, [offline])

  useEffect(() => {
    stage?.setTurbo(turbo)
  }, [stage, turbo])

  useEffect(() => {
    stage?.setReducedMotion(reducedMotion)
  }, [stage, reducedMotion])

  useEffect(() => {
    stage?.setCompact(offline)
  }, [stage, offline])

  useEffect(() => {
    if (!stage || !presentation) return
    let cancelled = false
    stage.setCompact(offline)
    stage
      .setPresentation(presentation, stopsRef.current)
      .then(() => {
        if (!cancelled) setReadyFor({ stage, presentation })
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(humanError(e))
      })
    return () => {
      cancelled = true
    }
  }, [stage, presentation, offline])

  const refreshHistory = useCallback(
    async (sessionId: string) => {
      if (offlineRef.current) {
        if (sessionRef.current?.id !== sessionId) return
        setRounds(emulator.rounds(sessionId))
        setLedger(emulator.ledger(sessionId))
        return
      }
      const [r, l] = await Promise.all([
        apiJSON(`/api/v1/sessions/${sessionId}/rounds`),
        apiJSON(`/api/v1/sessions/${sessionId}/ledger`),
      ])
      if (sessionRef.current?.id !== sessionId) return
      setRounds(parseRounds(r))
      setLedger(parseLedger(l))
    },
    [emulator],
  )

  const openSession = useCallback(
    async (source: Source, id: string) => {
      if (busyRef.current) return
      setAutoBoth(false)
      setOpening(true)
      setError('')
      setAnnounce('')
      try {
        if (offline) {
          const created = source === 'preview' ? emulator.createPreviewSession(id) : emulator.createSession(id)
          const sess = created.session
          const p = created.presentation
          stopsRef.current = randomStops(p)
          setSession(sess)
          sessionRef.current = sess
          setPresentation(p)
          setLedger(created.ledger)
          setRounds([])
          setSelectedRoundId('')
          setShownBalance(sess.balance)
          setLastWin(0)
          setSelected(itemKey(source, id))
          setSearchParams({ version: id }, { replace: true })
          return
        }
        const created =
          source === 'published'
            ? await apiJSON('/api/v1/sessions', { method: 'POST', body: JSON.stringify({ version_id: id }) })
            : await apiJSON('/api/v1/preview-sessions', { method: 'POST', body: JSON.stringify({ snapshot_id: id }) })
        const sess = parseSession(field(created, 'session'))
        const p = parsePresentation(await apiJSON(`/api/v1/sessions/${sess.id}/presentation`))
        stopsRef.current = randomStops(p)
        setSession(sess)
        sessionRef.current = sess
        setPresentation(p)
        setLedger(parseLedger(field(created, 'ledger')))
        setRounds([])
        setSelectedRoundId('')
        setShownBalance(sess.balance)
        setLastWin(0)
        setSelected(itemKey(source, id))
        setSearchParams(source === 'published' ? { version: id } : { snapshot: id }, { replace: true })
      } catch (e) {
        setError(humanError(e))
      } finally {
        setOpening(false)
      }
    },
    [emulator, offline, setAutoBoth, setSearchParams],
  )

  useEffect(() => {
    if (deepLinkDone.current) return
    deepLinkDone.current = true
    const version = searchParams.get('version')
    const snapshot = searchParams.get('snapshot')
    if (version) void openSession('published', version)
    else if (snapshot) void openSession('preview', snapshot)
  }, [searchParams, openSession])

  /** Base result, free spins, big win. Reels must already be landed on round.base. */
  const playOutcome = useCallback(async (s: SlotStage, round: RoundData, cycle: boolean) => {
    await s.presentSpin(round.base, { cycle: cycle && round.bonus.length === 0 })
    if (round.bonus.length > 0) {
      await s.banner('БЕСПЛАТНЫЕ ВРАЩЕНИЯ', `×${round.base.freeSpinsGrant || round.bonus.length}`, 1600)
      let fsWin = 0
      for (let i = 0; i < round.bonus.length; i++) {
        const spin = round.bonus[i]
        s.setFreeSpins(`БЕСПЛАТНЫЕ ВРАЩЕНИЯ ${i + 1} / ${round.bonus.length} · ${formatVC(fsWin)} VC`)
        s.startSpin()
        await sleepUnless(turboRef.current ? 380 : 420, () => s.isHurried)
        await s.land(spin.stops)
        await s.presentSpin(spin, { cycle: false })
        fsWin += spin.spinPayout
        s.setFreeSpins(`БЕСПЛАТНЫЕ ВРАЩЕНИЯ ${i + 1} / ${round.bonus.length} · ${formatVC(fsWin)} VC`)
        if (spin.freeSpinsGrant > 0) await s.banner('ЕЩЁ ВРАЩЕНИЯ', `+${spin.freeSpinsGrant}`, 1200)
      }
      await s.banner('ИТОГ БОНУСА', `${formatVC(fsWin)} VC`, 1700)
      s.setFreeSpins(null)
    }
    const tier = winTier(round.totalPayout, round.paidStake)
    if (tier === 'big' || tier === 'mega' || tier === 'epic') await s.bigWin(round.totalPayout, tier)
  }, [])

  const spin = useCallback(async () => {
    const s = stageRef.current
    const sess = sessionRef.current
    if (!s || !sess || busyRef.current) return
    if (sess.balance < sess.stakePerSpin) {
      setAutoBoth(false)
      setError('Недостаточно средств для ставки. Начните новую сессию.')
      return
    }
    setBusyBoth(true)
    setError('')
    setLastWin(0)
    setShownBalance(sess.balance - sess.stakePerSpin)
    s.startSpin()
    const minSpinMs = offlineRef.current || turboRef.current ? MIN_SPIN_TURBO_MS : MIN_SPIN_MS
    const minSpin = sleepUnless(minSpinMs, () => s.isHurried)
    const key = idempotencyKey()
    let round: RoundData
    let nextSession: SessionInfo
    try {
      if (offlineRef.current) {
        const result = emulator.spin(sess.id)
        round = result.round
        nextSession = result.session
      } else {
        const data = await apiJSON(`/api/v1/sessions/${sess.id}/spins`, {
          method: 'POST',
          headers: { 'Idempotency-Key': key },
          body: JSON.stringify({ idempotency_key: key }),
        })
        round = parseRound(field(data, 'round'))
        nextSession = parseSession(field(data, 'session'))
      }
    } catch (e) {
      await minSpin
      await s.land(stopsRef.current)
      setShownBalance(sess.balance)
      setError(humanError(e))
      setAutoBoth(false)
      setBusyBoth(false)
      return
    }
    await minSpin
    await s.land(round.base.stops)
    stopsRef.current = round.base.stops
    await playOutcome(s, round, !autoRef.current)
    const last = round.bonus.length > 0 ? round.bonus[round.bonus.length - 1] : round.base
    stopsRef.current = last.stops
    setSession(nextSession)
    sessionRef.current = nextSession
    setShownBalance(nextSession.balance)
    setLastWin(round.totalPayout)
    setSelectedRoundId(round.id)
    setAnnounce(
      round.totalPayout > 0
        ? `#${round.roundIndex}: выигрыш ${formatVC(round.totalPayout)} VC${round.bonus.length > 0 ? `, FS ×${round.bonus.length}` : ''}`
        : `#${round.roundIndex}: без выигрыша`,
    )
    void refreshHistory(nextSession.id).catch(() => {})
    setBusyBoth(false)
    if (autoRef.current) {
      if (nextSession.balance < nextSession.stakePerSpin) {
        setAutoBoth(false)
        setError('Автоигра остановлена: недостаточно средств.')
      } else {
        window.setTimeout(() => spinRef.current(), turboRef.current ? 220 : 280)
      }
    }
  }, [emulator, playOutcome, refreshHistory, setAutoBoth])

  useLayoutEffect(() => {
    spinRef.current = () => void spin()
  }, [spin])

  const replay = useCallback(
    async (round: RoundData) => {
      const s = stageRef.current
      if (!s || busyRef.current) return
      setAutoBoth(false)
      setBusyBoth(true)
      setAnnounce(`#${round.roundIndex}: повтор`)
      s.startSpin()
      await sleepUnless(turboRef.current ? 380 : 450, () => s.isHurried)
      await s.land(round.base.stops)
      await playOutcome(s, round, true)
      const last = round.bonus.length > 0 ? round.bonus[round.bonus.length - 1] : round.base
      stopsRef.current = last.stops
      setBusyBoth(false)
    },
    [playOutcome, setAutoBoth],
  )

  const onSpinButton = useCallback(() => {
    if (busyRef.current) {
      stageRef.current?.hurry()
      return
    }
    // Auto idle shows Stop — pressing it cancels auto instead of starting a manual spin.
    if (autoRef.current) {
      setAutoBoth(false)
      return
    }
    spinRef.current()
  }, [setAutoBoth])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.code !== 'Space' || ev.repeat) return
      const t = ev.target
      if (t instanceof HTMLElement && t.closest('input, select, textarea, button, summary, a')) return
      ev.preventDefault()
      onSpinButton()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSpinButton])

  const toggleAuto = () => {
    if (autoRef.current) {
      setAutoBoth(false)
      return
    }
    setAutoBoth(true)
    if (!busyRef.current) spinRef.current()
  }

  const canSpin = Boolean(session && stageReady && !busy && !opening && session.balance >= session.stakePerSpin)
  const selectedItem = catalog.find((c) => itemKey(c.source, c.id) === selected)
  const published = catalog.filter((c) => c.source === 'published')
  const previews = catalog.filter((c) => c.source === 'preview')
  const selectKnown = selected === '' || selectedItem !== undefined

  return (
    <div className={`play-shell${offline ? ' play-shell--offline' : ''}`}>
      <header className="play-header">
        <div>
          {!offline && (
            <>
              <p className="brand">SLOT LAB</p>
              <h1>Эмулятор</h1>
            </>
          )}
          <p className="lead">
            {offline
              ? 'Офлайн: результат считает локальная модель 3×5. Конструктор доступен локально, Math Lab скрыт.'
              : 'Результат каждого спина считает сервер — анимация только показывает его.'}
          </p>
          {offline && (
            <p className="play-offline-badge" role="status">
              Офлайн-режим
            </p>
          )}
        </div>
        <div className="play-header__tools">
          <label className="play-model">
            Модель
            <select value={selected} onChange={(ev) => setSelected(ev.target.value)} disabled={busy || opening}>
              {!selectKnown && <option value={selected}>Текущая сессия</option>}
              {catalog.length === 0 && selected === '' && <option value="">Нет опубликованных моделей</option>}
              {published.length > 0 && (
                <optgroup label={offline ? 'Локальные 3×5' : 'Опубликованные'}>
                  {published.map((c) => (
                    <option key={c.id} value={itemKey(c.source, c.id)} title={`${c.label} · ${c.geometry}`}>
                      {c.label} · {c.geometry}
                    </option>
                  ))}
                </optgroup>
              )}
              {previews.length > 0 && (
                <optgroup label={offline ? 'Локальный preview' : 'Preview из конструктора'}>
                  {previews.map((c) => (
                    <option key={c.id} value={itemKey(c.source, c.id)} title={`${c.label} · ${c.geometry}`}>
                      {c.label} · {c.geometry}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <button
            type="button"
            className="play-start"
            disabled={!selectedItem || busy || opening}
            onClick={() => selectedItem && void openSession(selectedItem.source, selectedItem.id)}
          >
            {opening ? 'Открываю…' : session ? 'Новая сессия' : 'Начать'}
          </button>
          {!offline && (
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
          )}
          <p className="nav-links">
            <a href="/play/">Эмулятор</a>
            <span aria-hidden="true">·</span>
            <a href="/builder/">Конструктор</a>
            {!offline && (
              <>
                <span aria-hidden="true">·</span>
                <a href="/lab/">Math Lab</a>
              </>
            )}
          </p>
        </div>
      </header>

      <div className={`play-layout${session ? '' : ' play-layout--solo'}`}>
        <main className="play-main">
          <div className={`play-stage-wrap${offline ? ' play-stage-wrap--compact' : ''}`}>
            <div
              className="play-stage"
              ref={hostRef}
              onClick={() => busyRef.current && stageRef.current?.hurry()}
              role="img"
              aria-label="Барабаны слота"
            />
            {!stageReady && (
              <div className="play-stage__placeholder">
                {stageError
                  ? `Графика недоступна: ${stageError}`
                  : opening || (session && !stageReady)
                    ? 'Загрузка барабанов…'
                    : 'Выберите модель и нажмите «Начать»'}
              </div>
            )}
          </div>
          <HudPanel
            balance={shownBalance}
            stake={session?.stakePerSpin ?? 0}
            lastWin={lastWin}
            reducedMotion={reducedMotion}
            sessionKind={session?.kind ?? ''}
          />
          <ControlBar
            canSpin={canSpin}
            spinning={busy}
            auto={auto}
            turbo={turbo}
            compact={offline}
            onSpin={onSpinButton}
            onToggleAuto={toggleAuto}
            onToggleTurbo={() => setTurbo((t) => !t)}
          />
          {error && (
            <p className="play-error" role="alert">
              {error}
            </p>
          )}
          <div className="play-round-plaque" aria-live="polite">
            <span className="play-round-plaque__label">Раунд</span>
            <span className="play-round-plaque__text">{announce}</span>
          </div>
          {session && (
            <button
              type="button"
              className="play-stats-toggle"
              aria-expanded={statsOpen}
              onClick={() => setStatsOpen((v) => !v)}
            >
              {statsOpen ? 'Скрыть статистику' : 'Статистика и история'}
            </button>
          )}
        </main>
        {session && (
          <div className={`play-stats-slot${statsOpen ? ' play-stats-slot--open' : ''}`}>
            <StatsPanels
              session={session}
              rounds={rounds}
              ledger={ledger}
              selectedRoundId={selectedRoundId}
              canReplay={stageReady && !busy}
              onSelectRound={setSelectedRoundId}
              onReplay={(r) => void replay(r)}
            />
          </div>
        )}
      </div>
    </div>
  )
}

```

