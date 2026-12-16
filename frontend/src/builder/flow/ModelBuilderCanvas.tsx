import {
  Background,
  type Connection,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
  ReactFlow,
} from '@xyflow/react'
import { useCallback, useMemo } from 'react'
import '@xyflow/react/dist/style.css'
import type { BuilderNodeData } from '../graph/graph-document-mapper'
import type { BuilderGraphDocument } from '../graph/graph-schema'
import { checkConnection } from '../graph/graph-validator'
import { BUILDER_NODE_TYPES } from './node-types'

type Props = {
  document: BuilderGraphDocument
  nodes: Node<BuilderNodeData>[]
  edges: Edge[]
  onNodesChange: OnNodesChange<Node<BuilderNodeData>>
  onEdgesChange: OnEdgesChange
  onConnect: (connection: Connection) => void
  onNodeSelect: (nodeId: string | null) => void
  connectionError: string
}

export function ModelBuilderCanvas(props: Props) {
  const isValidConnection = useCallback(
    (connection: Connection | Edge) => {
      if (
        !connection.source ||
        !connection.target ||
        !connection.sourceHandle ||
        !connection.targetHandle
      )
        return false
      return checkConnection(
        props.document,
        connection.source,
        connection.sourceHandle,
        connection.target,
        connection.targetHandle,
      ).ok
    },
    [props.document],
  )

  const defaultViewport = useMemo(
    () => props.document.viewport ?? { x: 0, y: 0, zoom: 0.75 },
    [props.document.viewport],
  )

  return (
    <div className="flow-canvas" role="application" aria-label="Граф модели">
      <ReactFlow
        nodes={props.nodes}
        edges={props.edges}
        nodeTypes={BUILDER_NODE_TYPES}
        onNodesChange={props.onNodesChange}
        onEdgesChange={props.onEdgesChange}
        onConnect={props.onConnect}
        isValidConnection={isValidConnection}
        onNodeClick={(_, node) => props.onNodeSelect(node.id)}
        onPaneClick={() => props.onNodeSelect(null)}
        fitView
        defaultViewport={defaultViewport}
        deleteKeyCode={['Backspace', 'Delete']}
        onBeforeDelete={async () =>
          window.confirm('Удалить выбранные элементы графа? Удаление можно отменить.')
        }
      >
        <Background />
        <MiniMap />
        <Controls />
      </ReactFlow>
      {props.connectionError ? <p className="error">{props.connectionError}</p> : null}
    </div>
  )
}
