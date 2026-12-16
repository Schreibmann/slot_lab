import type { BuilderNodeType } from '../graph/graph-schema'
import { SectionBody } from '../sections'
import type { BuilderModel, BuilderSectionId } from '../types'

type Props = {
  nodeType: BuilderNodeType | null
  model: BuilderModel
  modelName: string
  localIssues: string[]
  validationMessages: string[]
  validationStatus: string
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
  const featurePart =
    props.nodeType === 'feature.scatter'
      ? 'scatter'
      : props.nodeType === 'feature.freeSpins'
        ? 'freeSpins'
        : 'all'
  return (
    <aside className="flow-inspector" aria-label="Инспектор узла">
      <h2>Инспектор</h2>
      {!props.nodeType ? (
        <p className="hint">Выберите узел на холсте, чтобы изменить его настройки.</p>
      ) : null}
      <SectionBody
        section={section}
        featurePart={featurePart}
        hideFormActions
        model={props.model}
        onChange={props.onModelChange}
        modelName={props.modelName}
        onNameChange={props.onNameChange}
        templates={[]}
        onCreateFromTemplate={() => undefined}
        localIssues={props.localIssues}
        validationMessages={props.validationMessages}
        validationStatus={props.validationStatus}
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
