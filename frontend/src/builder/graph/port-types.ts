export type PortDirection = 'input' | 'output'

export type ModelPortType =
  | 'Geometry'
  | 'SymbolCatalog'
  | 'ReelConfiguration'
  | 'EvaluationRules'
  | 'Paytable'
  | 'ScatterRules'
  | 'FeatureRules'
  | 'PayoutPolicy'
  | 'ModelDefinitionFragment'

export type PortDefinition = {
  id: string
  direction: PortDirection
  dataType: ModelPortType
  required: boolean
  maxConnections?: number
  description: string
}

const COMPATIBLE: Record<ModelPortType, readonly ModelPortType[]> = {
  Geometry: ['Geometry'],
  SymbolCatalog: ['SymbolCatalog'],
  ReelConfiguration: ['ReelConfiguration'],
  EvaluationRules: ['EvaluationRules'],
  Paytable: ['Paytable'],
  ScatterRules: ['ScatterRules'],
  FeatureRules: ['FeatureRules'],
  PayoutPolicy: ['PayoutPolicy'],
  ModelDefinitionFragment: [
    'Geometry',
    'SymbolCatalog',
    'ReelConfiguration',
    'EvaluationRules',
    'Paytable',
    'ScatterRules',
    'FeatureRules',
    'PayoutPolicy',
    'ModelDefinitionFragment',
  ],
}

export function portsCompatible(source: ModelPortType, target: ModelPortType): boolean {
  return COMPATIBLE[source].includes(target) || COMPATIBLE[target].includes(source)
}
