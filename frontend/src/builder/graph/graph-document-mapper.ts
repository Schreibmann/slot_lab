import type { Edge, Node } from '@xyflow/react'
import type { BuilderDiagnostic } from './diagnostics'
import type { BuilderGraphDocument, BuilderNode } from './graph-schema'
import { NODE_REGISTRY } from './node-registry'

export type BuilderNodeData = {
  nodeType: BuilderNode['type']
  label: string
  summary: string
  status: 'UNCONFIGURED' | 'READY' | 'WARNING' | 'ERROR' | 'UNSUPPORTED' | 'STALE'
}

export function nodeUiStatus(
  doc: BuilderGraphDocument,
  node: BuilderNode,
  diagnostics: readonly BuilderDiagnostic[],
): BuilderNodeData['status'] {
  const related = diagnostics.filter((item) => item.nodeId === node.id)
  if (related.some((item) => item.severity === 'ERROR')) return 'ERROR'
  if (related.some((item) => item.severity === 'WARNING')) return 'WARNING'
  const required = NODE_REGISTRY[node.type].ports.filter(
    (port) => port.direction === 'input' && port.required,
  )
  const missing = required.some(
    (port) => !doc.edges.some((edge) => edge.target === node.id && edge.targetHandle === port.id),
  )
  if (missing) return 'UNCONFIGURED'
  return 'READY'
}

export function documentToFlow(
  doc: BuilderGraphDocument,
  diagnostics: readonly BuilderDiagnostic[] = [],
): { nodes: Node<BuilderNodeData>[]; edges: Edge[] } {
  const nodes: Node<BuilderNodeData>[] = doc.nodes.map((node) => ({
    id: node.id,
    type: 'builder',
    position: { ...node.position },
    data: {
      nodeType: node.type,
      label: node.ui?.titleOverride || NODE_REGISTRY[node.type].label,
      summary: summarizeNode(node),
      status: nodeUiStatus(doc, node, diagnostics),
    },
  }))
  const edges: Edge[] = doc.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle,
    targetHandle: edge.targetHandle,
  }))
  return { nodes, edges }
}

export function applyFlowPositions(doc: BuilderGraphDocument, nodes: Node[]): BuilderGraphDocument {
  const next = structuredClone(doc)
  const byId = new Map(nodes.map((n) => [n.id, n.position]))
  for (const node of next.nodes) {
    const pos = byId.get(node.id)
    if (pos) node.position = { x: pos.x, y: pos.y }
  }
  return next
}

function summarizeNode(node: BuilderNode): string {
  if (node.type === 'model.geometry') {
    const reels = node.config.reelCount
    const rows = node.config.visibleRowCount
    if (typeof reels === 'number' && typeof rows === 'number')
      return `${reels} барабана × ${rows} рядов`
  }
  if (node.type === 'model.evaluation' && node.config.mode === 'ALL_WAYS') return 'Все пути'
  if (node.type === 'model.evaluation' && node.config.mode === 'PAYLINES') return 'Линии'
  if (node.type === 'model.reelStrips' && Array.isArray(node.config.strips)) {
    const first = node.config.strips[0]
    const len = Array.isArray(first) ? first.length : 0
    return `ленты по ${len} позиций`
  }
  return NODE_REGISTRY[node.type].description
}
