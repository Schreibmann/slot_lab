import { describe, expect, it } from 'vitest'
import { paylines3x5 } from '../../mathcore/paylines'
import { PAYOUT_SCALE_3X5 } from '../../mathcore/profiles'
import { buildReferenceStrips } from '../../mathcore/strips'
import { defaultSymbolCatalog } from '../../mathcore/symbol'
import { DEFAULT_PAYTABLE, DEFAULT_SCATTER_TIERS } from '../types'
import referenceGraph from './conformance/reference-3x5-paylines.graph.json'
import { compileModelGraph } from './graph-compiler'
import { graphFromDefinition } from './graph-from-definition'
import { cloneGraphDocument, parseGraphDocument } from './graph-schema'

function sampleDefinition() {
  const strips = buildReferenceStrips()
  return {
    schema_version: '1',
    profile_id: 'slot-lab-3x5-paylines-25-v1',
    geometry: { reel_count: 3, visible_rows: 5 },
    mode: 'PAYLINES',
    strips,
    lines: paylines3x5(),
    payout_scale: { num: Number(PAYOUT_SCALE_3X5.num), den: Number(PAYOUT_SCALE_3X5.den) },
    capabilities: [
      'circular_reel_strips',
      'paylines',
      'wild_substitution',
      'scatter_awards',
      'free_spins_non_retrigger',
      'exact_rational_payouts',
    ],
    symbols: defaultSymbolCatalog(),
    paytable: DEFAULT_PAYTABLE,
    features: {
      scatter_tiers: DEFAULT_SCATTER_TIERS.map((t) => ({
        min_count: t.minCount,
        award_mult: t.awardMult,
        free_spins: t.freeSpins,
      })),
      free_spin_standard_mult: 2,
      allow_scatter_retrigger: false,
    },
  }
}

describe('graph compiler', () => {
  it('compiles the reference 3x5 paylines graph to the baseline definition', async () => {
    const baseline = sampleDefinition()
    const generated = graphFromDefinition(baseline, 'Reference 3×5 Paylines')
    const parsed = parseGraphDocument(referenceGraph)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) throw new Error('reference graph fixture failed to parse')
    const graph = parsed.document
    expect(generated.nodes.find((n) => n.type === 'model.reelStrips')?.config.strips).toEqual(
      graph.nodes.find((n) => n.type === 'model.reelStrips')?.config.strips,
    )
    const result = await compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    expect(result.ok).toBe(true)
    expect(result.modelDefinition?.strips).toEqual(baseline.strips)
    expect(result.modelDefinition?.lines).toEqual(baseline.lines)
    expect(result.modelDefinition?.paytable).toEqual(baseline.paytable)
    expect(result.modelDefinition?.payout_scale).toEqual(baseline.payout_scale)
    expect(result.modelDefinition?.geometry).toEqual(baseline.geometry)
    expect(result.semanticHash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('does not change semantic hash after a layout-only move', async () => {
    const graph = graphFromDefinition(sampleDefinition(), 'Reference')
    const first = await compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    const moved = cloneGraphDocument(graph)
    moved.nodes[0].position = { x: 999, y: 12 }
    moved.viewport = { x: 10, y: 20, zoom: 1.2 }
    const second = await compileModelGraph({ graph: moved, expectedModelSchemaVersion: '1' })
    expect(first.semanticHash).toBe(second.semanticHash)
  })

  it('changes semantic hash after a paytable edit', async () => {
    const graph = graphFromDefinition(sampleDefinition(), 'Reference')
    const first = await compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    const edited = cloneGraphDocument(graph)
    const pay = edited.nodes.find((n) => n.type === 'model.paytable')
    if (!pay || typeof pay.config.awards !== 'object' || pay.config.awards === null) {
      throw new Error('paytable node missing')
    }
    const awards = pay.config.awards
    if (!awards || typeof awards !== 'object' || Array.isArray(awards)) {
      throw new Error('paytable awards missing')
    }
    Object.assign(awards, { CHERRY: { num: 3, den: 1 } })
    const second = await compileModelGraph({ graph: edited, expectedModelSchemaVersion: '1' })
    expect(second.ok).toBe(true)
    expect(first.semanticHash).not.toBe(second.semanticHash)
  })

  it('does not mutate the input graph', async () => {
    const graph = graphFromDefinition(sampleDefinition(), 'Reference')
    const before = JSON.stringify(graph)
    await compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    expect(JSON.stringify(graph)).toBe(before)
  })

  it('rejects unsupported retrigger', async () => {
    const graph = graphFromDefinition(sampleDefinition(), 'Reference')
    const fs = graph.nodes.find((n) => n.type === 'feature.freeSpins')
    if (!fs) throw new Error('free spins node missing')
    fs.config.allowScatterRetrigger = true
    const result = await compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    expect(result.ok).toBe(false)
    expect(result.diagnostics.some((d) => d.code === 'MODEL_CAPABILITY_RETRIGGER')).toBe(true)
  })
})
