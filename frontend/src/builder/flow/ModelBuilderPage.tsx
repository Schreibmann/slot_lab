import { type Connection, type Edge, type Node, useEdgesState, useNodesState } from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type Snapshot, setToken, type Template, type ValidationReport } from '../../api'
import { useOfflineMode } from '../../play/offline/useOfflineMode'
import { createModelBuilderService } from '../application/create-model-builder-service'
import type { SaveState, WorkspaceDraft } from '../application/model-builder-service'
import { formatPercent, parseMetricNumber } from '../formatMetrics'
import {
  applyBuilderModelToGraph,
  builderModelFromGraph,
  definitionFromGraphPartial,
} from '../graph/builder-model-from-graph'
import type { BuilderDiagnostic } from '../graph/diagnostics'
import {
  applyFlowPositions,
  type BuilderNodeData,
  documentToFlow,
  nodeUiStatus,
} from '../graph/graph-document-mapper'
import {
  type BuilderGraphDocument,
  type BuilderNodeType,
  cloneGraphDocument,
} from '../graph/graph-schema'
import { checkConnection } from '../graph/graph-validator'
import { NODE_REGISTRY } from '../graph/node-registry'
import { localDraftStore } from '../infrastructure/local-draft-store'
import { latestOfflineDraft } from '../infrastructure/offline-model-builder-adapter'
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

type CatalogState = 'loading' | 'ready' | 'error'

export function ModelBuilderPage() {
  const { offline } = useOfflineMode()
  const service = useMemo(() => createModelBuilderService(offline), [offline])
  const [templates, setTemplates] = useState<Template[]>([])
  const [catalogState, setCatalogState] = useState<CatalogState>('loading')
  const [workspace, setWorkspace] = useState<WorkspaceDraft | null>(null)
  const [graph, setGraph] = useState<BuilderGraphDocument | null>(null)
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<BuilderNodeData>>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [diagnostics, setDiagnostics] = useState<BuilderDiagnostic[]>([])
  const [compiledOnce, setCompiledOnce] = useState(false)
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
  const [chancesStale, setChancesStale] = useState(false)
  const [analysisNote, setAnalysisNote] = useState(
    offline
      ? 'Точный анализ в офлайне недоступен.'
      : 'Точный анализ выполняется после проверки модели.',
  )
  const [connectionError, setConnectionError] = useState('')
  const [gate, setGate] = useState(() => sessionStorage.getItem('slotlab_gate_token') || '')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const history = useRef<BuilderGraphDocument[]>([])
  const future = useRef<BuilderGraphDocument[]>([])
  const compileTimer = useRef<number>(0)

  const model = graph ? builderModelFromGraph(graph) : null
  const selectedType = graph?.nodes.find((n) => n.id === selectedId)?.type ?? null
  const presentTypes = graph?.nodes.map((node) => node.type) ?? []

  const syncFlow = useCallback(
    (doc: BuilderGraphDocument, nextDiagnostics: readonly BuilderDiagnostic[] = []) => {
      const flow = documentToFlow(doc, nextDiagnostics)
      setNodes(flow.nodes)
      setEdges(flow.edges)
    },
    [setEdges, setNodes],
  )

  const pushHistory = useCallback((doc: BuilderGraphDocument) => {
    history.current.push(cloneGraphDocument(doc))
    if (history.current.length > 50) history.current.shift()
    future.current = []
  }, [])

  const runCompile = useCallback(
    async (doc: BuilderGraphDocument) => {
      const result = await service.compile(doc)
      setDiagnostics(result.diagnostics)
      setCompiledOnce(true)
      setNodes((prev) =>
        prev.map((node) => {
          const source = doc.nodes.find((item) => item.id === node.id)
          if (!source) return node
          const status = nodeUiStatus(doc, source, result.diagnostics)
          if (node.data.status === status) return node
          return { ...node, data: { ...node.data, status } }
        }),
      )
      return result
    },
    [service, setNodes],
  )

  const commitGraph = useCallback(
    (next: BuilderGraphDocument, semantic: boolean) => {
      if (graph) pushHistory(graph)
      setGraph(next)
      syncFlow(next, diagnostics)
      setSaveState('DIRTY')
      setSnapshot(null)
      setValidation(null)
      setVersionId('')
      setPublished(false)
      if (semantic) {
        setChancesStale(true)
        window.clearTimeout(compileTimer.current)
        compileTimer.current = window.setTimeout(() => {
          void runCompile(next)
        }, 250)
      }
    },
    [diagnostics, graph, pushHistory, runCompile, syncFlow],
  )

  const openWorkspace = useCallback(
    (created: WorkspaceDraft, statusText: string) => {
      setWorkspace(created)
      setGraph(created.graph)
      syncFlow(created.graph)
      setSaveState('SAVED')
      setStatus(statusText)
      setDiagnostics([])
      setCompiledOnce(false)
      setChancesStale(false)
      localDraftStore.rememberLastDraft(created.draft.id)
      void runCompile(created.graph)
    },
    [runCompile, syncFlow],
  )

  useEffect(() => {
    let cancelled = false
    setCatalogState('loading')
    void service
      .listTemplates()
      .then(async (items) => {
        if (cancelled) return
        setTemplates(items)
        setCatalogState('ready')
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
      .catch((e: unknown) => {
        if (cancelled) return
        setCatalogState('error')
        setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [offline, openWorkspace, service])

  async function createFromTemplate(templateId: string) {
    setBusy(true)
    setError('')
    try {
      const created = await service.createFromTemplate('Моя модель', templateId)
      openWorkspace(
        created,
        created.provenance === 'local'
          ? 'Локальный черновик создан.'
          : 'Серверный черновик создан.',
      )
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
      const previous = isRecordDefinition(workspace.draft.definition)
        ? workspace.draft.definition
        : definitionFromGraphPartial(graph)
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
    const result = await runCompile(graph)
    setStatus(result.ok ? 'Модель собрана.' : 'Сборка модели не удалась.')
  }

  async function validateNow() {
    if (!workspace || !graph) return
    setBusy(true)
    setError('')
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
    setChancesStale(false)
  }

  async function monteCarloNow() {
    if (!graph) return
    const compiled = await service.compile(graph)
    if (!compiled.ok || !compiled.modelDefinition) {
      setError('Сначала соберите модель.')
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
    setEmpirical(
      `${formatPercent(result.meanReturn)} · seed ${result.seed} · ${result.rounds} раундов`,
    )
    setChancesStale(false)
  }

  async function publishNow() {
    if (!snapshot || !validation || validation.status !== 'PASSED') {
      setError('Нужна успешная проверка перед публикацией.')
      return
    }
    setBusy(true)
    try {
      const version = await service.createVersion(
        snapshot.id,
        validation.id,
        graph?.metadata.name || 'v1',
      )
      await service.publishVersion(version.id)
      setVersionId(version.id)
      setPublished(true)
      setStatus(
        service.provenance === 'local'
          ? 'Локальная demo-публикация создана.'
          : 'Модель опубликована.',
      )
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
        setError(
          'Офлайн-превью 3 reels × 3 rows недоступно: локальная модель поддерживает только 3×5.',
        )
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
      if (
        !graph ||
        !connection.source ||
        !connection.target ||
        !connection.sourceHandle ||
        !connection.targetHandle
      )
        return
      const check = checkConnection(
        graph,
        connection.source,
        connection.sourceHandle,
        connection.target,
        connection.targetHandle,
      )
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
        next.edges = next.edges.filter(
          (e) => !removed.includes(e.source) && !removed.includes(e.target),
        )
        pushHistory(graph)
        setChancesStale(true)
        void runCompile(next)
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
      setChancesStale(true)
      void runCompile(next)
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
    syncFlow(prev, diagnostics)
    setChancesStale(true)
    void runCompile(prev)
  }, [diagnostics, graph, runCompile, syncFlow])

  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next || !graph) return
    history.current.push(cloneGraphDocument(graph))
    setGraph(next)
    syncFlow(next, diagnostics)
    setChancesStale(true)
    void runCompile(next)
  }, [diagnostics, graph, runCompile, syncFlow])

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
        try {
          const parsed: unknown = JSON.parse(text)
          const created = await service.importDocument(parsed, 'Импортированная модель')
          openWorkspace(created, 'Импорт создал новый черновик.')
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Не удалось прочитать файл импорта.')
        }
      })
    }
    input.click()
  }

  function focusNode(nodeId?: string) {
    if (!nodeId) return
    setSelectedId(nodeId)
    setInspectorOpen(true)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input, select, textarea')) return
      if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
        event.preventDefault()
        undo()
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        (event.key === 'y' || (event.shiftKey && event.key === 'Z'))
      ) {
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
  }, [duplicateSelected, redo, undo])

  return (
    <div className="builder-shell builder-shell--flow">
      <header className="lab-header">
        <div>
          <p className="brand">SLOT LAB</p>
          <h1>Конструктор модели</h1>
          <p className="lead">Соберите граф, проверьте модель и запустите эмулятор.</p>
          {offline ? (
            <p className="offline-badge" role="status">
              Локальный конструктор · без серверной публикации
            </p>
          ) : null}
        </div>
        <div className="lab-header__tools">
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
                autoComplete="off"
              />
            </label>
          ) : null}
          <nav className="nav-links" aria-label="Разделы лаборатории">
            <a href="/play/">Эмулятор</a>
            <span aria-hidden="true">·</span>
            <a href="/builder/" aria-current="page">
              Конструктор
            </a>
            {!offline ? (
              <>
                <span aria-hidden="true">·</span>
                <a href="/lab/">Math Lab</a>
              </>
            ) : null}
          </nav>
        </div>
      </header>

      {!workspace || !graph || !model ? (
        <section className="template-picker">
          <h2>Выберите шаблон</h2>
          {catalogState === 'loading' ? <p className="hint">Загрузка шаблонов…</p> : null}
          {catalogState === 'error' ? (
            <p className="error" role="alert">
              Не удалось загрузить шаблоны. {error}
            </p>
          ) : null}
          {catalogState === 'ready' && templates.length === 0 ? (
            <p className="hint">
              Шаблоны недоступны. Можно импортировать модель или проверить связь с сервером.
            </p>
          ) : null}
          <div className="template-grid">
            {templates.map((item) => (
              <button
                key={item.id}
                type="button"
                className="template-card"
                disabled={busy}
                onClick={() => void createFromTemplate(item.id)}
              >
                <strong>{item.label}</strong>
                <span>{item.mode || 'шаблон'}</span>
              </button>
            ))}
          </div>
          {catalogState === 'ready' ? (
            <button type="button" className="secondary" onClick={importDoc}>
              Импорт
            </button>
          ) : null}
        </section>
      ) : (
        <>
          <ModelBuilderToolbar
            modelName={graph.metadata.name}
            dirty={saveState === 'DIRTY'}
            saveState={saveState}
            provenance={service.provenance}
            busy={busy}
            checked={validation?.status === 'PASSED'}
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
          <p className="hint" aria-live="polite">
            {status}
          </p>
          <div className="flow-drawer-toggle">
            <button
              type="button"
              className="secondary"
              aria-expanded={paletteOpen}
              onClick={() => setPaletteOpen((open) => !open)}
            >
              {paletteOpen ? 'Скрыть узлы' : 'Узлы'}
            </button>
            <button
              type="button"
              className="secondary"
              aria-expanded={inspectorOpen}
              onClick={() => setInspectorOpen((open) => !open)}
            >
              {inspectorOpen ? 'Скрыть инспектор' : 'Инспектор'}
            </button>
          </div>
          <div className="flow-layout">
            <div className={`flow-palette-slot${paletteOpen ? ' is-open' : ''}`}>
              <NodePalette presentTypes={presentTypes} onAdd={addNode} />
            </div>
            <ModelBuilderCanvas
              document={graph}
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChangeWrapped}
              onEdgesChange={onEdgesChangeWrapped}
              onConnect={onConnect}
              onNodeSelect={(id) => {
                setSelectedId(id)
                if (id) setInspectorOpen(true)
              }}
              connectionError={connectionError}
            />
            <div className={`flow-inspector-slot${inspectorOpen ? ' is-open' : ''}`}>
              <NodeInspector
                nodeType={selectedType}
                model={model}
                modelName={graph.metadata.name}
                localIssues={diagnostics
                  .filter((item) => item.nodeId === selectedId)
                  .map((item) => item.message)}
                validationMessages={validation?.messages ?? []}
                validationStatus={validation?.status ?? ''}
                onModelChange={(nextModel) =>
                  commitGraph(applyBuilderModelToGraph(graph, nextModel, model), true)
                }
                onNameChange={(name) => {
                  const next = cloneGraphDocument(graph)
                  next.metadata.name = name
                  commitGraph(next, false)
                }}
              />
            </div>
          </div>
          <DiagnosticsPanel
            diagnostics={diagnostics}
            compiled={compiledOnce}
            validationMessages={validation?.messages ?? []}
            onFocus={focusNode}
          />
          <AnalysisPanel
            targetRtp="96%"
            theoretical={theoretical}
            empirical={empirical}
            analysisNote={analysisNote}
            stale={chancesStale}
          />
        </>
      )}

      {error && catalogState !== 'error' ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
