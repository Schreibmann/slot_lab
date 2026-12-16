import { stripFromCounts, wireToBuilder } from '../mapDefinition'
import type { BuilderModel } from '../types'
import { type BuilderGraphDocument, isRecord } from './graph-schema'

export function definitionFromGraphPartial(doc: BuilderGraphDocument): Record<string, unknown> {
  const geometry = doc.nodes.find((n) => n.type === 'model.geometry')
  const symbols = doc.nodes.find((n) => n.type === 'model.symbolCatalog')
  const reels = doc.nodes.find((n) => n.type === 'model.reelStrips')
  const evaluation = doc.nodes.find((n) => n.type === 'model.evaluation')
  const paytable = doc.nodes.find((n) => n.type === 'model.paytable')
  const scatter = doc.nodes.find((n) => n.type === 'feature.scatter')
  const freeSpins = doc.nodes.find((n) => n.type === 'feature.freeSpins')
  const payout = doc.nodes.find((n) => n.type === 'model.payoutPolicy')

  const visibleRows =
    geometry && typeof geometry.config.visibleRowCount === 'number'
      ? geometry.config.visibleRowCount
      : 5
  const strips = reels && Array.isArray(reels.config.strips) ? reels.config.strips : [[], [], []]
  const mode = evaluation?.config.mode === 'ALL_WAYS' ? 'ALL_WAYS' : 'PAYLINES'
  return {
    schema_version: '1',
    profile_id: typeof geometry?.config.profileId === 'string' ? geometry.config.profileId : '',
    geometry: { reel_count: 3, visible_rows: visibleRows },
    mode,
    strips,
    lines: Array.isArray(evaluation?.config.lines) ? evaluation?.config.lines : [],
    payout_scale: isRecord(payout?.config.payoutScale)
      ? payout?.config.payoutScale
      : { num: 1, den: 1 },
    capabilities: Array.isArray(payout?.config.capabilities) ? payout?.config.capabilities : [],
    symbols: Array.isArray(symbols?.config.symbols) ? symbols?.config.symbols : [],
    paytable: isRecord(paytable?.config.awards) ? paytable?.config.awards : {},
    features: {
      scatter_tiers: Array.isArray(scatter?.config.tiers)
        ? scatter.config.tiers.map((tier) => {
            if (!isRecord(tier)) return { min_count: 0, award_mult: 0, free_spins: 0 }
            return {
              min_count: typeof tier.minCount === 'number' ? tier.minCount : 0,
              award_mult: typeof tier.awardMult === 'number' ? tier.awardMult : 0,
              free_spins: typeof tier.freeSpins === 'number' ? tier.freeSpins : 0,
            }
          })
        : [],
      free_spin_standard_mult:
        typeof freeSpins?.config.freeSpinStandardMult === 'number'
          ? freeSpins.config.freeSpinStandardMult
          : 2,
      allow_scatter_retrigger: Boolean(freeSpins?.config.allowScatterRetrigger),
    },
  }
}

export function builderModelFromGraph(doc: BuilderGraphDocument): BuilderModel {
  return wireToBuilder(definitionFromGraphPartial(doc))
}

export function applyBuilderModelToGraph(
  doc: BuilderGraphDocument,
  model: BuilderModel,
  previous?: BuilderModel,
): BuilderGraphDocument {
  const next = structuredClone(doc)
  const countsChanged =
    !previous ||
    JSON.stringify(previous.stripCounts) !== JSON.stringify(model.stripCounts) ||
    JSON.stringify(previous.symbols) !== JSON.stringify(model.symbols)
  for (const node of next.nodes) {
    if (node.type === 'model.geometry') {
      node.config = {
        reelCount: 3,
        visibleRowCount: model.geometry.visibleRows,
        profileId: model.profileId,
      }
    }
    if (node.type === 'model.symbolCatalog') node.config = { symbols: model.symbols }
    if (node.type === 'model.reelStrips') {
      const current = Array.isArray(node.config.strips) ? node.config.strips : []
      const keepOrdered =
        !countsChanged &&
        current.length === 3 &&
        current.every((strip) => Array.isArray(strip) && strip.length === 100)
      node.config = {
        strips: keepOrdered
          ? current
          : model.stripCounts.map((counts) => stripFromCounts(counts, model.symbols)),
        stopSelection: 'UNIFORM',
      }
    }
    if (node.type === 'model.evaluation') node.config = { mode: model.mode, lines: model.lines }
    if (node.type === 'model.paytable')
      node.config = { awards: model.paytable, stakeBasis: 'TOTAL_STAKE' }
    if (node.type === 'feature.scatter')
      node.config = { tiers: model.scatterTiers, stakeBasis: 'TOTAL_STAKE' }
    if (node.type === 'feature.freeSpins') {
      node.config = {
        freeSpinStandardMult: model.freeSpinStandardMult,
        allowScatterRetrigger: model.allowScatterRetrigger,
        awards: model.scatterTiers.map((t) => ({ minCount: t.minCount, freeSpins: t.freeSpins })),
      }
    }
    if (node.type === 'model.payoutPolicy') {
      const target = typeof node.config.targetRtp === 'number' ? node.config.targetRtp : 0.96
      node.config = {
        payoutScale: model.payoutScale,
        targetRtp: target,
        capabilities: model.capabilities,
      }
    }
  }
  return next
}
