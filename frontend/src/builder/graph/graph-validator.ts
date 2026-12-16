import { type BuilderDiagnostic, errorDiag, sortDiagnostics, warningDiag } from './diagnostics'
import { type BuilderGraphDocument, type BuilderNode, isBuilderNodeType } from './graph-schema'
import { getPort, NODE_REGISTRY } from './node-registry'
import { portsCompatible } from './port-types'

export type ConnectionCheck = {
  ok: boolean
  reason?: string
}

function nodeById(doc: BuilderGraphDocument): Map<string, BuilderNode> {
  return new Map(doc.nodes.map((n) => [n.id, n]))
}

export function checkConnection(
  doc: BuilderGraphDocument,
  sourceId: string,
  sourceHandle: string,
  targetId: string,
  targetHandle: string,
  ignoreEdgeId?: string,
): ConnectionCheck {
  const nodes = nodeById(doc)
  const source = nodes.get(sourceId)
  const target = nodes.get(targetId)
  if (!source || !target) return { ok: false, reason: 'Узел соединения не найден.' }
  if (sourceId === targetId) return { ok: false, reason: 'Нельзя соединять узел сам с собой.' }
  const sourcePort = getPort(source.type, sourceHandle)
  const targetPort = getPort(target.type, targetHandle)
  if (!sourcePort) return { ok: false, reason: 'Исходящий порт не найден.' }
  if (!targetPort) return { ok: false, reason: 'Входящий порт не найден.' }
  if (sourcePort.direction !== 'output')
    return { ok: false, reason: 'Источник должен быть выходным портом.' }
  if (targetPort.direction !== 'input')
    return { ok: false, reason: 'Приёмник должен быть входным портом.' }
  if (!portsCompatible(sourcePort.dataType, targetPort.dataType)) {
    return {
      ok: false,
      reason: `Несовместимые типы портов: ${sourcePort.dataType} → ${targetPort.dataType}.`,
    }
  }
  const existing = doc.edges.filter((e) => e.id !== ignoreEdgeId)
  if (
    existing.some(
      (e) =>
        e.source === sourceId &&
        e.sourceHandle === sourceHandle &&
        e.target === targetId &&
        e.targetHandle === targetHandle,
    )
  ) {
    return { ok: false, reason: 'Такое соединение уже существует.' }
  }
  const targetCount = existing.filter(
    (e) => e.target === targetId && e.targetHandle === targetHandle,
  ).length
  const max = targetPort.maxConnections ?? 1
  if (targetCount >= max) return { ok: false, reason: 'Входной порт уже занят.' }
  if (wouldCycle(doc, sourceId, targetId, ignoreEdgeId))
    return { ok: false, reason: 'Соединение создаёт цикл.' }
  return { ok: true }
}

function wouldCycle(
  doc: BuilderGraphDocument,
  sourceId: string,
  targetId: string,
  ignoreEdgeId?: string,
): boolean {
  const adj = new Map<string, string[]>()
  for (const node of doc.nodes) adj.set(node.id, [])
  for (const edge of doc.edges) {
    if (edge.id === ignoreEdgeId) continue
    const list = adj.get(edge.source)
    if (list) list.push(edge.target)
  }
  const stack = [targetId]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const cur = stack.pop()
    if (!cur || seen.has(cur)) continue
    if (cur === sourceId) return true
    seen.add(cur)
    for (const next of adj.get(cur) ?? []) stack.push(next)
  }
  return false
}

export function validateGraphStructure(
  doc: BuilderGraphDocument,
  publishable: boolean,
): BuilderDiagnostic[] {
  const diagnostics: BuilderDiagnostic[] = []
  const nodes = nodeById(doc)
  const typeCounts = new Map<string, number>()

  for (const node of doc.nodes) {
    typeCounts.set(node.type, (typeCounts.get(node.type) ?? 0) + 1)
    if (!NODE_REGISTRY[node.type]) {
      diagnostics.push(
        errorDiag('GRAPH_NODE_UNKNOWN_TYPE', `Неизвестный тип узла ${node.type}.`, {
          nodeId: node.id,
        }),
      )
    }
  }

  for (const [type, count] of typeCounts) {
    if (!isBuilderNodeType(type)) continue
    const entry = NODE_REGISTRY[type]
    if (entry.unique && count > 1) {
      diagnostics.push(
        errorDiag(
          'GRAPH_NODE_DUPLICATE_SEMANTIC',
          `Тип ${type} может встречаться только один раз.`,
        ),
      )
    }
  }

  const outputs = doc.nodes.filter((n) => n.type === 'model.output')
  if (outputs.length === 0) {
    diagnostics.push(
      publishable
        ? errorDiag('GRAPH_OUTPUT_MISSING', 'Для публикации нужен ровно один узел выхода модели.')
        : warningDiag('GRAPH_OUTPUT_MISSING', 'Узел выхода модели ещё не добавлен.'),
    )
  } else if (outputs.length > 1) {
    diagnostics.push(
      errorDiag('GRAPH_OUTPUT_DUPLICATE', 'В графе должен быть ровно один узел выхода модели.'),
    )
  }

  const connected = new Set<string>()
  for (const edge of doc.edges) {
    const source = nodes.get(edge.source)
    const target = nodes.get(edge.target)
    if (!source) {
      diagnostics.push(
        errorDiag('GRAPH_EDGE_DANGLING', `Ребро ${edge.id}: исходный узел не найден.`, {
          edgeId: edge.id,
        }),
      )
      continue
    }
    if (!target) {
      diagnostics.push(
        errorDiag('GRAPH_EDGE_DANGLING', `Ребро ${edge.id}: целевой узел не найден.`, {
          edgeId: edge.id,
        }),
      )
      continue
    }
    connected.add(source.id)
    connected.add(target.id)
    const check = checkConnection(
      doc,
      edge.source,
      edge.sourceHandle,
      edge.target,
      edge.targetHandle,
      edge.id,
    )
    if (!check.ok) {
      diagnostics.push(
        errorDiag('GRAPH_PORT_INVALID', check.reason ?? 'Некорректное соединение.', {
          edgeId: edge.id,
          nodeId: target.id,
        }),
      )
    }
  }

  for (const node of doc.nodes) {
    const entry = NODE_REGISTRY[node.type]
    for (const port of entry.ports) {
      if (port.direction !== 'input' || !port.required) continue
      const count = doc.edges.filter(
        (e) => e.target === node.id && e.targetHandle === port.id,
      ).length
      if (count === 0) {
        diagnostics.push(
          publishable
            ? errorDiag(
                'GRAPH_REQUIRED_INPUT_MISSING',
                `Узел «${entry.label}»: не подключён обязательный вход ${port.id}.`,
                {
                  nodeId: node.id,
                  fieldPath: port.id,
                },
              )
            : warningDiag(
                'GRAPH_REQUIRED_INPUT_MISSING',
                `Узел «${entry.label}»: обязательный вход ${port.id} пока не подключён.`,
                {
                  nodeId: node.id,
                  fieldPath: port.id,
                },
              ),
        )
      }
    }
    if (!connected.has(node.id) && node.type !== 'model.output') {
      diagnostics.push(
        publishable
          ? errorDiag('GRAPH_NODE_ORPHAN', `Узел «${entry.label}» не связан с графом.`, {
              nodeId: node.id,
            })
          : warningDiag('GRAPH_NODE_ORPHAN', `Узел «${entry.label}» пока не связан.`, {
              nodeId: node.id,
            }),
      )
    }
  }

  if (hasCycle(doc)) {
    diagnostics.push(errorDiag('GRAPH_EDGE_CYCLE', 'Граф содержит цикл. Циклы запрещены.'))
  }

  return sortDiagnostics(diagnostics)
}

function hasCycle(doc: BuilderGraphDocument): boolean {
  const adj = new Map<string, string[]>()
  for (const node of doc.nodes) adj.set(node.id, [])
  for (const edge of doc.edges) {
    const list = adj.get(edge.source)
    if (list) list.push(edge.target)
  }
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (visited.has(id)) return false
    visiting.add(id)
    for (const next of adj.get(id) ?? []) {
      if (dfs(next)) return true
    }
    visiting.delete(id)
    visited.add(id)
    return false
  }
  for (const node of doc.nodes) {
    if (dfs(node.id)) return true
  }
  return false
}

export function topologicalNodeIds(doc: BuilderGraphDocument): string[] {
  const indeg = new Map<string, number>()
  const adj = new Map<string, string[]>()
  for (const node of doc.nodes) {
    indeg.set(node.id, 0)
    adj.set(node.id, [])
  }
  for (const edge of doc.edges) {
    if (!indeg.has(edge.target) || !adj.has(edge.source)) continue
    adj.get(edge.source)?.push(edge.target)
    indeg.set(edge.target, (indeg.get(edge.target) ?? 0) + 1)
  }
  const ready = [...indeg.entries()]
    .filter(([, n]) => n === 0)
    .map(([id]) => id)
    .sort()
  const order: string[] = []
  while (ready.length > 0) {
    const id = ready.shift()
    if (!id) break
    order.push(id)
    const nexts = (adj.get(id) ?? []).slice().sort()
    for (const next of nexts) {
      const n = (indeg.get(next) ?? 0) - 1
      indeg.set(next, n)
      if (n === 0) {
        ready.push(next)
        ready.sort()
      }
    }
  }
  return order
}
