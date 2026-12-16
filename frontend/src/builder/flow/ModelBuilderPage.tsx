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
