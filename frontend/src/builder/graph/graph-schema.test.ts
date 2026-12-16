import { describe, expect, it } from 'vitest'
import { paylines3x5 } from '../../mathcore/paylines'
import { PAYOUT_SCALE_3X5 } from '../../mathcore/profiles'
import { buildReferenceStrips } from '../../mathcore/strips'
import { defaultSymbolCatalog } from '../../mathcore/symbol'
import { DEFAULT_PAYTABLE, DEFAULT_SCATTER_TIERS } from '../types'
import { blankGraph, graphFromDefinition } from './graph-from-definition'
import { migrateGraphDocument } from './graph-migrations'
import { MAX_NODES, parseGraphDocument } from './graph-schema'
import { checkConnection, validateGraphStructure } from './graph-validator'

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

describe('graph schema', () => {
  it('parses a valid document', () => {
    const doc = graphFromDefinition(sampleDefinition(), 'Reference')
    const parsed = parseGraphDocument(doc)
    expect(parsed.ok).toBe(true)
  })

  it('rejects unsupported schema version', () => {
    const doc = { ...blankGraph('x'), schemaVersion: 2 }
    const parsed = migrateGraphDocument(doc)
    expect(parsed.ok).toBe(false)
    expect(parsed.diagnostics[0]?.code).toBe('GRAPH_SCHEMA_VERSION')
  })

  it('rejects duplicate node ids', () => {
    const doc = blankGraph('x')
    doc.nodes.push({ ...doc.nodes[0], id: 'output-1' })
    const parsed = parseGraphDocument(doc)
    expect(parsed.ok).toBe(false)
    expect(parsed.diagnostics.some((d) => d.code === 'GRAPH_NODE_DUPLICATE_ID')).toBe(true)
  })

  it('rejects unknown node type', () => {
    const doc = blankGraph('x')
    const raw = {
      ...doc,
      nodes: [{ id: 'n1', type: 'script.eval', position: { x: 0, y: 0 }, config: {} }],
    }
    const parsed = parseGraphDocument(raw)
    expect(parsed.ok).toBe(false)
    expect(parsed.diagnostics.some((d) => d.code === 'GRAPH_NODE_UNKNOWN_TYPE')).toBe(true)
  })

  it('enforces node limits', () => {
    const doc = blankGraph('x')
    const nodes = Array.from({ length: MAX_NODES + 1 }, (_, i) => ({
      id: `n${i}`,
      type: 'model.geometry',
      position: { x: i, y: 0 },
      config: { reelCount: 3, visibleRowCount: 5 },
    }))
    const parsed = parseGraphDocument({ ...doc, nodes })
    expect(parsed.ok).toBe(false)
    expect(parsed.diagnostics.some((d) => d.code === 'GRAPH_SCHEMA_NODE_LIMIT')).toBe(true)
  })

  it('rejects incompatible ports', () => {
    const doc = graphFromDefinition(sampleDefinition(), 'Reference')
    const check = checkConnection(doc, 'geometry-1', 'geometry', 'paytable-1', 'symbols')
    expect(check.ok).toBe(false)
  })

  it('reports missing output on a blank publishable graph', () => {
    const doc = blankGraph('x')
    doc.nodes = []
    const diags = validateGraphStructure(doc, true)
    expect(diags.some((d) => d.code === 'GRAPH_OUTPUT_MISSING')).toBe(true)
  })
})
