import { wireToBuilder } from '../mapDefinition'
import {
  BUILDER_VERSION,
  type BuilderEdge,
  type BuilderGraphDocument,
  type BuilderNode,
} from './graph-schema'
import { NODE_REGISTRY } from './node-registry'

function node(
  id: string,
  type: BuilderNode['type'],
  x: number,
  y: number,
  config: Record<string, unknown>,
): BuilderNode {
  return { id, type, position: { x, y }, config }
}

function edge(
  id: string,
  source: string,
  sourceHandle: string,
  target: string,
  targetHandle: string,
): BuilderEdge {
  return { id, source, sourceHandle, target, targetHandle }
}

export function graphFromDefinition(definition: unknown, name: string): BuilderGraphDocument {
  const model = wireToBuilder(definition)
  const def =
    definition && typeof definition === 'object' && !Array.isArray(definition) ? definition : {}
  const stripsUnknown = 'strips' in def ? def.strips : undefined
  let ordered: [string[], string[], string[]] = [[], [], []]
  if (Array.isArray(stripsUnknown) && stripsUnknown.length === 3) {
    const parsed = stripsUnknown.map((strip) =>
      Array.isArray(strip) ? strip.filter((s): s is string => typeof s === 'string') : [],
    )
    if (parsed[0] && parsed[1] && parsed[2]) ordered = [parsed[0], parsed[1], parsed[2]]
  }

  const nodes: BuilderNode[] = [
    node('geometry-1', 'model.geometry', 80, 80, {
      reelCount: model.geometry.reelCount,
      visibleRowCount: model.geometry.visibleRows,
      profileId: model.profileId,
    }),
    node('symbols-1', 'model.symbolCatalog', 80, 280, { symbols: model.symbols }),
    node('reels-1', 'model.reelStrips', 380, 160, { strips: ordered, stopSelection: 'UNIFORM' }),
    node('evaluation-1', 'model.evaluation', 380, 400, { mode: model.mode, lines: model.lines }),
    node('paytable-1', 'model.paytable', 680, 260, {
      awards: model.paytable,
      stakeBasis: 'TOTAL_STAKE',
    }),
    node('scatter-1', 'feature.scatter', 680, 500, {
      tiers: model.scatterTiers,
      stakeBasis: 'TOTAL_STAKE',
    }),
    node('free-spins-1', 'feature.freeSpins', 980, 500, {
      freeSpinStandardMult: model.freeSpinStandardMult,
      allowScatterRetrigger: model.allowScatterRetrigger,
      awards: model.scatterTiers.map((t) => ({ minCount: t.minCount, freeSpins: t.freeSpins })),
    }),
    node('payout-policy-1', 'model.payoutPolicy', 980, 260, {
      payoutScale: model.payoutScale,
      targetRtp: 0.96,
      capabilities: model.capabilities,
    }),
    node('output-1', 'model.output', 1280, 340, {}),
  ]

  const edges: BuilderEdge[] = [
    edge('e1', 'geometry-1', 'geometry', 'reels-1', 'geometry'),
    edge('e2', 'symbols-1', 'symbols', 'reels-1', 'symbols'),
    edge('e3', 'geometry-1', 'geometry', 'evaluation-1', 'geometry'),
    edge('e4', 'symbols-1', 'symbols', 'paytable-1', 'symbols'),
    edge('e5', 'symbols-1', 'symbols', 'scatter-1', 'symbols'),
    edge('e6', 'scatter-1', 'scatter', 'free-spins-1', 'scatter'),
    edge('e7', 'evaluation-1', 'evaluation', 'payout-policy-1', 'evaluation'),
    edge('e8', 'paytable-1', 'paytable', 'payout-policy-1', 'paytable'),
    edge('e9', 'free-spins-1', 'features', 'payout-policy-1', 'features'),
    edge('e10', 'geometry-1', 'geometry', 'output-1', 'geometry'),
    edge('e11', 'reels-1', 'reels', 'output-1', 'reels'),
    edge('e12', 'evaluation-1', 'evaluation', 'output-1', 'evaluation'),
    edge('e13', 'paytable-1', 'paytable', 'output-1', 'paytable'),
    edge('e14', 'scatter-1', 'scatter', 'output-1', 'scatter'),
    edge('e15', 'free-spins-1', 'features', 'output-1', 'features'),
    edge('e16', 'payout-policy-1', 'payoutPolicy', 'output-1', 'payoutPolicy'),
  ]

  return {
    schemaVersion: 1,
    builderVersion: BUILDER_VERSION,
    metadata: { name },
    nodes,
    edges,
    viewport: { x: 0, y: 0, zoom: 0.7 },
  }
}

export function blankGraph(name: string): BuilderGraphDocument {
  return {
    schemaVersion: 1,
    builderVersion: BUILDER_VERSION,
    metadata: { name },
    nodes: [
      {
        id: 'output-1',
        type: 'model.output',
        position: { x: 720, y: 240 },
        config: { ...NODE_REGISTRY['model.output'].defaultConfig },
      },
    ],
    edges: [],
  }
}
