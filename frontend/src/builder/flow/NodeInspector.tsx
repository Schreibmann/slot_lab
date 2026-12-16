import { SectionBody } from '../sections'
import type { BuilderModel, BuilderSectionId } from '../types'
import type { BuilderNodeType } from '../graph/graph-schema'

type Props = {
  nodeType: BuilderNodeType | null
  model: BuilderModel
  modelName: string
  onModelChange: (next: BuilderModel) => void
  onNameChange: (name: string) => void
}

function sectionFor(type: BuilderNodeType | null): BuilderSectionId {
  if (type === 'model.geometry') return 'field'
  if (type === 'model.symbolCatalog') return 'symbols'
  if (type === 'model.reelStrips') return 'strips'
  if (type === 'model.evaluation') return 'lines'
  if (type === 'model.paytable') return 'paytable'
  if (type === 'feature.scatter' || type === 'feature.freeSpins') return 'features'
  if (type === 'model.payoutPolicy') return 'scale'
  if (type === 'model.output') return 'check'
  return 'name'
}

export function NodeInspector(props: Props) {
  const section = sectionFor(props.nodeType)
  return (
    <aside className="flow-inspector" aria-label="Инспектор узла">
      <p className="status-rail__brand">Инспектор</p>
      {!props.nodeType ? <p className="hint">Выберите узел на холсте.</p> : null}
      <SectionBody
        section={section}
        model={props.model}
        onChange={props.onModelChange}
        modelName={props.modelName}
        onNameChange={props.onNameChange}
        templates={[]}
        onCreateFromTemplate={() => undefined}
        localIssues={[]}
        validationMessages={[]}
        validationStatus=""
        analysisMetrics={null}
        onSave={() => undefined}
        onCheck={() => undefined}
        onAnalyze={() => undefined}
        onPublish={() => undefined}
        onPlay={() => undefined}
        busy={false}
        canCheck={false}
        canAnalyze={false}
        canPublish={false}
        canPlay={false}
        analyzeHint=""
        hasWorkspace
      />
    </aside>
  )
}
