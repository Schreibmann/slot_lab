import { Handle, type Node, type NodeProps, Position } from '@xyflow/react'
import type { BuilderNodeData } from '../../graph/graph-document-mapper'
import { NODE_REGISTRY } from '../../graph/node-registry'

type BuilderFlowNode = Node<BuilderNodeData, 'builder'>

const STATUS_LABEL: Record<BuilderNodeData['status'], string> = {
  UNCONFIGURED: 'Не настроен',
  READY: 'Готов',
  WARNING: 'Предупреждение',
  ERROR: 'Ошибка',
  UNSUPPORTED: 'Не поддерживается',
  STALE: 'Устарело',
}

const CATEGORY_LABEL: Record<string, string> = {
  model: 'Модель',
  feature: 'Бонус',
  output: 'Выход',
}

export function BuilderNodeView({ data, selected }: NodeProps<BuilderFlowNode>) {
  const entry = NODE_REGISTRY[data.nodeType]
  const inputs = entry.ports.filter((p) => p.direction === 'input')
  const outputs = entry.ports.filter((p) => p.direction === 'output')
  return (
    <div className={`flow-node${selected ? ' is-selected' : ''}`} data-status={data.status}>
      <div className="flow-node__meta">
        <span className="flow-node__category">
          {CATEGORY_LABEL[entry.category] ?? entry.category}
        </span>
        <span className="flow-node__status">{STATUS_LABEL[data.status]}</span>
      </div>
      <strong className="flow-node__title">{data.label}</strong>
      <p className="flow-node__summary">{data.summary}</p>
      {inputs.map((port, index) => (
        <Handle
          key={port.id}
          id={port.id}
          type="target"
          position={Position.Left}
          style={{ top: 28 + index * 16 }}
          aria-label={`${data.label}: вход ${port.description}`}
        />
      ))}
      {outputs.map((port, index) => (
        <Handle
          key={port.id}
          id={port.id}
          type="source"
          position={Position.Right}
          style={{ top: 28 + index * 16 }}
          aria-label={`${data.label}: выход ${port.description}`}
        />
      ))}
    </div>
  )
}
