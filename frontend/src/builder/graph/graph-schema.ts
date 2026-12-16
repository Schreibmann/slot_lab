import { type BuilderDiagnostic, errorDiag, sortDiagnostics } from './diagnostics'

export const GRAPH_SCHEMA_VERSION = 1
export const BUILDER_VERSION = '1.0.0'
export const MAX_GRAPH_BYTES = 512_000
export const MAX_GRAPH_DEPTH = 16
export const MAX_NODES = 64
export const MAX_EDGES = 128
export const MAX_ID_LENGTH = 64
export const MAX_STRING_LENGTH = 256

export type BuilderNodeType =
  | 'model.geometry'
  | 'model.symbolCatalog'
  | 'model.reelStrips'
  | 'model.evaluation'
  | 'model.paytable'
  | 'feature.scatter'
  | 'feature.freeSpins'
  | 'model.payoutPolicy'
  | 'model.output'

export const BUILDER_NODE_TYPES: readonly BuilderNodeType[] = [
  'model.geometry',
  'model.symbolCatalog',
  'model.reelStrips',
  'model.evaluation',
  'model.paytable',
  'feature.scatter',
  'feature.freeSpins',
  'model.payoutPolicy',
  'model.output',
]

export type BuilderNode = {
  id: string
  type: BuilderNodeType
  position: { x: number; y: number }
  config: Record<string, unknown>
  ui?: {
    collapsed?: boolean
    titleOverride?: string
  }
}

export type BuilderEdge = {
  id: string
  source: string
  sourceHandle: string
  target: string
  targetHandle: string
}

export type BuilderGraphDocument = {
  schemaVersion: 1
  builderVersion: string
  modelRef?: {
    modelId?: string
    draftId?: string
    draftRevision?: number
  }
  metadata: {
    name: string
    description?: string
    tags?: string[]
  }
  nodes: BuilderNode[]
  edges: BuilderEdge[]
  viewport?: {
    x: number
    y: number
    zoom: number
  }
  layout?: {
    inspectorWidth?: number
    paletteCollapsed?: boolean
  }
}

export type GraphParseResult =
  | { ok: true; document: BuilderGraphDocument; diagnostics: BuilderDiagnostic[] }
  | { ok: false; diagnostics: BuilderDiagnostic[] }

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isBuilderNodeType(value: unknown): value is BuilderNodeType {
  return (
    value === 'model.geometry' ||
    value === 'model.symbolCatalog' ||
    value === 'model.reelStrips' ||
    value === 'model.evaluation' ||
    value === 'model.paytable' ||
    value === 'feature.scatter' ||
    value === 'feature.freeSpins' ||
    value === 'model.payoutPolicy' ||
    value === 'model.output'
  )
}

function jsonDepth(value: unknown, depth: number): number {
  if (depth > MAX_GRAPH_DEPTH) return depth
  if (Array.isArray(value)) {
    let max = depth
    for (const item of value) max = Math.max(max, jsonDepth(item, depth + 1))
    return max
  }
  if (isRecord(value)) {
    let max = depth
    for (const item of Object.values(value)) max = Math.max(max, jsonDepth(item, depth + 1))
    return max
  }
  return depth
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function optionalString(value: unknown, max = MAX_STRING_LENGTH): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || value.length > max) return undefined
  return value
}

function parsePosition(value: unknown): { x: number; y: number } | null {
  if (!isRecord(value) || !finiteNumber(value.x) || !finiteNumber(value.y)) return null
  return { x: value.x, y: value.y }
}

function parseNode(
  value: unknown,
  index: number,
  diagnostics: BuilderDiagnostic[],
): BuilderNode | null {
  if (!isRecord(value)) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_NODE_SHAPE', `Узел ${index} имеет неверную форму.`))
    return null
  }
  if (typeof value.id !== 'string' || !ID_RE.test(value.id)) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_NODE_ID', `Узел ${index}: недопустимый id.`))
    return null
  }
  if (!isBuilderNodeType(value.type)) {
    diagnostics.push(
      errorDiag('GRAPH_NODE_UNKNOWN_TYPE', `Узел ${value.id}: неизвестный тип.`, {
        nodeId: value.id,
      }),
    )
    return null
  }
  const position = parsePosition(value.position)
  if (!position) {
    diagnostics.push(
      errorDiag('GRAPH_SCHEMA_NODE_POSITION', `Узел ${value.id}: нет корректной позиции.`, {
        nodeId: value.id,
      }),
    )
    return null
  }
  if (!isRecord(value.config)) {
    diagnostics.push(
      errorDiag('GRAPH_NODE_CONFIG_SHAPE', `Узел ${value.id}: config должен быть объектом.`, {
        nodeId: value.id,
      }),
    )
    return null
  }
  const node: BuilderNode = {
    id: value.id,
    type: value.type,
    position,
    config: value.config,
  }
  if (isRecord(value.ui)) {
    node.ui = {
      collapsed: typeof value.ui.collapsed === 'boolean' ? value.ui.collapsed : undefined,
      titleOverride: optionalString(value.ui.titleOverride),
    }
  }
  return node
}

function parseEdge(
  value: unknown,
  index: number,
  diagnostics: BuilderDiagnostic[],
): BuilderEdge | null {
  if (!isRecord(value)) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_EDGE_SHAPE', `Ребро ${index} имеет неверную форму.`))
    return null
  }
  const fields: Array<keyof BuilderEdge> = [
    'id',
    'source',
    'sourceHandle',
    'target',
    'targetHandle',
  ]
  for (const key of fields) {
    if (typeof value[key] !== 'string' || !ID_RE.test(value[key])) {
      diagnostics.push(
        errorDiag('GRAPH_SCHEMA_EDGE_FIELD', `Ребро ${index}: недопустимое поле ${key}.`),
      )
      return null
    }
  }
  if (
    typeof value.id !== 'string' ||
    typeof value.source !== 'string' ||
    typeof value.sourceHandle !== 'string' ||
    typeof value.target !== 'string' ||
    typeof value.targetHandle !== 'string'
  ) {
    return null
  }
  return {
    id: value.id,
    source: value.source,
    sourceHandle: value.sourceHandle,
    target: value.target,
    targetHandle: value.targetHandle,
  }
}

export function parseGraphDocument(input: unknown, rawBytes?: number): GraphParseResult {
  const diagnostics: BuilderDiagnostic[] = []
  if (rawBytes !== undefined && rawBytes > MAX_GRAPH_BYTES) {
    return {
      ok: false,
      diagnostics: [errorDiag('GRAPH_SCHEMA_SIZE', 'Документ графа превышает лимит размера.')],
    }
  }
  if (!isRecord(input)) {
    return {
      ok: false,
      diagnostics: [errorDiag('GRAPH_SCHEMA_SHAPE', 'Документ графа должен быть объектом.')],
    }
  }
  if (jsonDepth(input, 1) > MAX_GRAPH_DEPTH) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_DEPTH', 'Документ графа слишком глубоко вложен.'))
  }
  if (input.schemaVersion !== GRAPH_SCHEMA_VERSION) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_VERSION', 'Неподдерживаемая версия схемы графа.'))
  }
  const builderVersion = typeof input.builderVersion === 'string' ? input.builderVersion : ''
  if (!builderVersion || builderVersion.length > MAX_STRING_LENGTH) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_BUILDER_VERSION', 'Некорректный builderVersion.'))
  }
  if (
    !isRecord(input.metadata) ||
    typeof input.metadata.name !== 'string' ||
    input.metadata.name.length > MAX_STRING_LENGTH
  ) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_METADATA', 'Некорректные метаданные модели.'))
  }
  if (!Array.isArray(input.nodes)) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_NODES', 'Поле nodes должно быть массивом.'))
  }
  if (!Array.isArray(input.edges)) {
    diagnostics.push(errorDiag('GRAPH_SCHEMA_EDGES', 'Поле edges должно быть массивом.'))
  }
  if (diagnostics.some((d) => d.severity === 'ERROR')) {
    return { ok: false, diagnostics: sortDiagnostics(diagnostics) }
  }

  const nodesRaw = Array.isArray(input.nodes) ? input.nodes : []
  const edgesRaw = Array.isArray(input.edges) ? input.edges : []
  if (nodesRaw.length > MAX_NODES) {
    diagnostics.push(
      errorDiag('GRAPH_SCHEMA_NODE_LIMIT', `Слишком много узлов: ${nodesRaw.length}.`),
    )
  }
  if (edgesRaw.length > MAX_EDGES) {
    diagnostics.push(
      errorDiag('GRAPH_SCHEMA_EDGE_LIMIT', `Слишком много рёбер: ${edgesRaw.length}.`),
    )
  }

  const nodes: BuilderNode[] = []
  const nodeIds = new Set<string>()
  nodesRaw.forEach((item, index) => {
    const node = parseNode(item, index, diagnostics)
    if (!node) return
    if (nodeIds.has(node.id)) {
      diagnostics.push(
        errorDiag('GRAPH_NODE_DUPLICATE_ID', `Повторяющийся id узла ${node.id}.`, {
          nodeId: node.id,
        }),
      )
      return
    }
    nodeIds.add(node.id)
    nodes.push(node)
  })

  const edges: BuilderEdge[] = []
  const edgeIds = new Set<string>()
  edgesRaw.forEach((item, index) => {
    const edge = parseEdge(item, index, diagnostics)
    if (!edge) return
    if (edgeIds.has(edge.id)) {
      diagnostics.push(
        errorDiag('GRAPH_EDGE_DUPLICATE_ID', `Повторяющийся id ребра ${edge.id}.`, {
          edgeId: edge.id,
        }),
      )
      return
    }
    edgeIds.add(edge.id)
    edges.push(edge)
  })

  const metadata = isRecord(input.metadata) ? input.metadata : { name: '' }
  const name = typeof metadata.name === 'string' ? metadata.name : ''
  const document: BuilderGraphDocument = {
    schemaVersion: 1,
    builderVersion,
    metadata: {
      name,
      description: optionalString(metadata.description, 1024),
      tags: Array.isArray(metadata.tags)
        ? metadata.tags.filter(
            (t): t is string => typeof t === 'string' && t.length <= MAX_STRING_LENGTH,
          )
        : undefined,
    },
    nodes,
    edges,
  }

  if (isRecord(input.modelRef)) {
    document.modelRef = {
      modelId: optionalString(input.modelRef.modelId),
      draftId: optionalString(input.modelRef.draftId),
      draftRevision:
        typeof input.modelRef.draftRevision === 'number' &&
        Number.isInteger(input.modelRef.draftRevision)
          ? input.modelRef.draftRevision
          : undefined,
    }
  }
  if (
    isRecord(input.viewport) &&
    finiteNumber(input.viewport.x) &&
    finiteNumber(input.viewport.y) &&
    finiteNumber(input.viewport.zoom)
  ) {
    document.viewport = { x: input.viewport.x, y: input.viewport.y, zoom: input.viewport.zoom }
  }
  if (isRecord(input.layout)) {
    document.layout = {
      inspectorWidth: finiteNumber(input.layout.inspectorWidth)
        ? input.layout.inspectorWidth
        : undefined,
      paletteCollapsed:
        typeof input.layout.paletteCollapsed === 'boolean'
          ? input.layout.paletteCollapsed
          : undefined,
    }
  }

  const sorted = sortDiagnostics(diagnostics)
  if (sorted.some((d) => d.severity === 'ERROR')) return { ok: false, diagnostics: sorted }
  return { ok: true, document, diagnostics: sorted }
}

export function cloneGraphDocument(doc: BuilderGraphDocument): BuilderGraphDocument {
  return structuredClone(doc)
}

export function semanticPayload(doc: BuilderGraphDocument): unknown {
  return {
    schemaVersion: doc.schemaVersion,
    nodes: doc.nodes
      .map((n) => ({ id: n.id, type: n.type, config: n.config }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    edges: doc.edges
      .map((e) => ({
        id: e.id,
        source: e.source,
        sourceHandle: e.sourceHandle,
        target: e.target,
        targetHandle: e.targetHandle,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  }
}
