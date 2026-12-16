import type { BuilderNodeType } from './graph-schema'
import type { PortDefinition } from './port-types'

export type NodeCategory = 'model' | 'feature' | 'output'

export type NodeRegistryEntry = {
  type: BuilderNodeType
  version: string
  label: string
  category: NodeCategory
  description: string
  unique: boolean
  ports: readonly PortDefinition[]
  defaultConfig: Record<string, unknown>
}

const geometryPorts: readonly PortDefinition[] = [
  {
    id: 'geometry',
    direction: 'output',
    dataType: 'Geometry',
    required: false,
    description: 'Геометрия поля',
  },
]

const symbolPorts: readonly PortDefinition[] = [
  {
    id: 'symbols',
    direction: 'output',
    dataType: 'SymbolCatalog',
    required: false,
    description: 'Каталог символов',
  },
]

const reelPorts: readonly PortDefinition[] = [
  {
    id: 'geometry',
    direction: 'input',
    dataType: 'Geometry',
    required: true,
    maxConnections: 1,
    description: 'Геометрия',
  },
  {
    id: 'symbols',
    direction: 'input',
    dataType: 'SymbolCatalog',
    required: true,
    maxConnections: 1,
    description: 'Символы',
  },
  {
    id: 'reels',
    direction: 'output',
    dataType: 'ReelConfiguration',
    required: false,
    description: 'Ленты барабанов',
  },
]

const evaluationPorts: readonly PortDefinition[] = [
  {
    id: 'geometry',
    direction: 'input',
    dataType: 'Geometry',
    required: true,
    maxConnections: 1,
    description: 'Геометрия',
  },
  {
    id: 'evaluation',
    direction: 'output',
    dataType: 'EvaluationRules',
    required: false,
    description: 'Правила оценки',
  },
]

const paytablePorts: readonly PortDefinition[] = [
  {
    id: 'symbols',
    direction: 'input',
    dataType: 'SymbolCatalog',
    required: true,
    maxConnections: 1,
    description: 'Символы',
  },
  {
    id: 'paytable',
    direction: 'output',
    dataType: 'Paytable',
    required: false,
    description: 'Таблица выплат',
  },
]

const scatterPorts: readonly PortDefinition[] = [
  {
    id: 'symbols',
    direction: 'input',
    dataType: 'SymbolCatalog',
    required: true,
    maxConnections: 1,
    description: 'Символы',
  },
  {
    id: 'scatter',
    direction: 'output',
    dataType: 'ScatterRules',
    required: false,
    description: 'Правила Scatter',
  },
]

const freeSpinPorts: readonly PortDefinition[] = [
  {
    id: 'scatter',
    direction: 'input',
    dataType: 'ScatterRules',
    required: true,
    maxConnections: 1,
    description: 'Scatter',
  },
  {
    id: 'features',
    direction: 'output',
    dataType: 'FeatureRules',
    required: false,
    description: 'Бонусные правила',
  },
]

const payoutPorts: readonly PortDefinition[] = [
  {
    id: 'evaluation',
    direction: 'input',
    dataType: 'EvaluationRules',
    required: true,
    maxConnections: 1,
    description: 'Оценка',
  },
  {
    id: 'paytable',
    direction: 'input',
    dataType: 'Paytable',
    required: true,
    maxConnections: 1,
    description: 'Выплаты',
  },
  {
    id: 'features',
    direction: 'input',
    dataType: 'FeatureRules',
    required: false,
    maxConnections: 1,
    description: 'Бонусы',
  },
  {
    id: 'payoutPolicy',
    direction: 'output',
    dataType: 'PayoutPolicy',
    required: false,
    description: 'Политика выплат',
  },
]

const outputPorts: readonly PortDefinition[] = [
  {
    id: 'geometry',
    direction: 'input',
    dataType: 'Geometry',
    required: true,
    maxConnections: 1,
    description: 'Геометрия',
  },
  {
    id: 'reels',
    direction: 'input',
    dataType: 'ReelConfiguration',
    required: true,
    maxConnections: 1,
    description: 'Барабаны',
  },
  {
    id: 'evaluation',
    direction: 'input',
    dataType: 'EvaluationRules',
    required: true,
    maxConnections: 1,
    description: 'Оценка',
  },
  {
    id: 'paytable',
    direction: 'input',
    dataType: 'Paytable',
    required: true,
    maxConnections: 1,
    description: 'Выплаты',
  },
  {
    id: 'scatter',
    direction: 'input',
    dataType: 'ScatterRules',
    required: false,
    maxConnections: 1,
    description: 'Scatter',
  },
  {
    id: 'features',
    direction: 'input',
    dataType: 'FeatureRules',
    required: false,
    maxConnections: 1,
    description: 'Бонусы',
  },
  {
    id: 'payoutPolicy',
    direction: 'input',
    dataType: 'PayoutPolicy',
    required: true,
    maxConnections: 1,
    description: 'Политика выплат',
  },
]

export const NODE_REGISTRY: Record<BuilderNodeType, NodeRegistryEntry> = {
  'model.geometry': {
    type: 'model.geometry',
    version: '1',
    label: 'Геометрия',
    category: 'model',
    description: 'Число барабанов и видимых рядов.',
    unique: true,
    ports: geometryPorts,
    defaultConfig: { reelCount: 3, visibleRowCount: 5, profileId: '' },
  },
  'model.symbolCatalog': {
    type: 'model.symbolCatalog',
    version: '1',
    label: 'Символы',
    category: 'model',
    description: 'Идентификаторы и роли символов.',
    unique: true,
    ports: symbolPorts,
    defaultConfig: { symbols: [] },
  },
  'model.reelStrips': {
    type: 'model.reelStrips',
    version: '1',
    label: 'Ленты барабанов',
    category: 'model',
    description: 'Упорядоченные ленты и правило выбора стопа.',
    unique: true,
    ports: reelPorts,
    defaultConfig: { strips: [[], [], []], stopSelection: 'UNIFORM' },
  },
  'model.evaluation': {
    type: 'model.evaluation',
    version: '1',
    label: 'Оценка выигрыша',
    category: 'model',
    description: 'Paylines или All Ways.',
    unique: true,
    ports: evaluationPorts,
    defaultConfig: { mode: 'PAYLINES', lines: [] },
  },
  'model.paytable': {
    type: 'model.paytable',
    version: '1',
    label: 'Таблица выплат',
    category: 'model',
    description: 'Множители выплат и база ставки.',
    unique: true,
    ports: paytablePorts,
    defaultConfig: { awards: {}, stakeBasis: 'TOTAL_STAKE' },
  },
  'feature.scatter': {
    type: 'feature.scatter',
    version: '1',
    label: 'Scatter',
    category: 'feature',
    description: 'Пороги Scatter и база ставки.',
    unique: true,
    ports: scatterPorts,
    defaultConfig: { tiers: [], stakeBasis: 'TOTAL_STAKE' },
  },
  'feature.freeSpins': {
    type: 'feature.freeSpins',
    version: '1',
    label: 'Бесплатные вращения',
    category: 'feature',
    description: 'Награды FS, множитель и retrigger.',
    unique: true,
    ports: freeSpinPorts,
    defaultConfig: { freeSpinStandardMult: 2, allowScatterRetrigger: false, awards: [] },
  },
  'model.payoutPolicy': {
    type: 'model.payoutPolicy',
    version: '1',
    label: 'Политика выплат',
    category: 'model',
    description: 'Масштаб выплат и целевой RTP как ограничение дизайна.',
    unique: true,
    ports: payoutPorts,
    defaultConfig: { payoutScale: { num: 1, den: 1 }, targetRtp: null, capabilities: [] },
  },
  'model.output': {
    type: 'model.output',
    version: '1',
    label: 'Выход модели',
    category: 'output',
    description: 'Собирает каноническое определение модели.',
    unique: true,
    ports: outputPorts,
    defaultConfig: {},
  },
}

export function getNodeEntry(type: string): NodeRegistryEntry | null {
  if (type === 'model.geometry') return NODE_REGISTRY['model.geometry']
  if (type === 'model.symbolCatalog') return NODE_REGISTRY['model.symbolCatalog']
  if (type === 'model.reelStrips') return NODE_REGISTRY['model.reelStrips']
  if (type === 'model.evaluation') return NODE_REGISTRY['model.evaluation']
  if (type === 'model.paytable') return NODE_REGISTRY['model.paytable']
  if (type === 'feature.scatter') return NODE_REGISTRY['feature.scatter']
  if (type === 'feature.freeSpins') return NODE_REGISTRY['feature.freeSpins']
  if (type === 'model.payoutPolicy') return NODE_REGISTRY['model.payoutPolicy']
  if (type === 'model.output') return NODE_REGISTRY['model.output']
  return null
}

export function getPort(type: BuilderNodeType, portId: string): PortDefinition | null {
  return NODE_REGISTRY[type].ports.find((p) => p.id === portId) ?? null
}

export function paletteEntries(): NodeRegistryEntry[] {
  return Object.values(NODE_REGISTRY)
}
