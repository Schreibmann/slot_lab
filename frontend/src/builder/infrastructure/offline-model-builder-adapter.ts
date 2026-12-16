import { paylines3x5 } from '../../mathcore/paylines'
import { allOfflineProfiles } from '../../mathcore/profiles'
import { defaultSymbolCatalog } from '../../mathcore/symbol'
import type {
  ModelBuilderApplicationService,
  WorkspaceDraft,
} from '../application/model-builder-service'
import { compileModelGraph } from '../graph/graph-compiler'
import { graphFromDefinition } from '../graph/graph-from-definition'
import { type BuilderGraphDocument, parseGraphDocument } from '../graph/graph-schema'
import { validateBuilderLocal, wireToBuilder } from '../mapDefinition'
import { DEFAULT_PAYTABLE, DEFAULT_SCATTER_TIERS } from '../types'
import type { OfflineMcRequest, OfflineMcResponse } from '../workers/offline-mc.worker'
import { localDraftStore } from './local-draft-store'

function templateDefinition(templateId: string): Record<string, unknown> | null {
  const profile = allOfflineProfiles().find(
    (p) => p.versionId === templateId || p.id === templateId,
  )
  if (!profile) return null
  return {
    schema_version: '1',
    profile_id: profile.id,
    geometry: { reel_count: 3, visible_rows: 5 },
    mode: profile.mode,
    strips: profile.strips,
    lines: profile.mode === 'PAYLINES' ? paylines3x5() : [],
    payout_scale: { num: Number(profile.payoutScale.num), den: Number(profile.payoutScale.den) },
    capabilities: [
      'circular_reel_strips',
      profile.mode === 'PAYLINES' ? 'paylines' : 'all_ways',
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

function runWorker(req: OfflineMcRequest): Promise<OfflineMcResponse> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/offline-mc.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (event: MessageEvent<OfflineMcResponse>) => {
      worker.terminate()
      resolve(event.data)
    }
    worker.onerror = (err) => {
      worker.terminate()
      reject(err)
    }
    worker.postMessage(req)
  })
}

export function createOfflineModelBuilderService(): ModelBuilderApplicationService {
  return {
    provenance: 'local',
    async listTemplates() {
      return allOfflineProfiles().map((p) => ({
        id: p.versionId,
        label: `${p.label} (локальный шаблон)`,
        profile_id: p.id,
        mode: p.mode,
      }))
    },
    async createFromTemplate(name, templateId) {
      const definition = templateDefinition(templateId)
      if (!definition) throw new Error('Локальный шаблон не найден.')
      const graph = graphFromDefinition(definition, name)
      const compiled = await compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
      const draft = localDraftStore.createDraft(
        name,
        graph,
        compiled.modelDefinition ?? definition,
        compiled.semanticHash ?? null,
      )
      return toWorkspace(draft)
    },
    async loadDraft(draftId) {
      const draft = localDraftStore.getDraft(draftId)
      if (!draft) throw new Error('Локальный черновик не найден.')
      return toWorkspace(draft)
    },
    async saveDraft(input) {
      const saved = localDraftStore.saveDraft({
        draftId: input.draftId,
        modelId: localDraftStore.getDraft(input.draftId)?.modelId ?? input.draftId,
        name: input.name,
        revision: input.expectedRevision,
        graph: input.graph,
        definition: input.definition,
        semanticHash: input.semanticHash,
        expectedRevision: input.expectedRevision,
      })
      return {
        id: saved.draftId,
        model_id: saved.modelId,
        name: saved.name,
        revision: saved.revision,
        definition: saved.definition,
      }
    },
    compile(graph) {
      return compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    },
    async createSnapshot(draftId) {
      const draft = localDraftStore.getDraft(draftId)
      if (!draft) throw new Error('Локальный черновик не найден.')
      const compiled = await compileModelGraph({
        graph: draft.graph,
        expectedModelSchemaVersion: '1',
      })
      if (!compiled.ok || !compiled.modelDefinition || !compiled.semanticHash) {
        throw new Error('Нельзя создать снимок: граф не компилируется.')
      }
      const snap = localDraftStore.saveSnapshot(
        draft,
        compiled.modelDefinition,
        compiled.semanticHash,
      )
      return {
        id: snap.id,
        draft_id: snap.draftId,
        content_hash: snap.contentHash,
        revision: snap.revision,
      }
    },
    async validateSnapshot(snapshotId) {
      const snap = localDraftStore.getSnapshot(snapshotId)
      if (!snap) throw new Error('Локальный снимок не найден.')
      const issues = validateBuilderLocal(wireToBuilder(snap.definition))
      const report = localDraftStore.saveValidation(
        snap,
        issues.length === 0 ? 'PASSED' : 'FAILED',
        issues,
      )
      return { id: report.id, status: report.status, messages: report.messages }
    },
    async analyzeSnapshot() {
      return {
        unavailable: true,
        reason: 'Точный анализ в браузере недоступен: TS-зеркало реализует только play-path 3×5.',
      }
    },
    async runMonteCarlo(input) {
      const result = await runWorker(input)
      if (!result.ok) return { unavailable: true, reason: result.error }
      return {
        evidenceClass: 'EMPIRICAL',
        rounds: result.rounds,
        seed: result.seed,
        meanReturn: result.meanReturn,
      }
    },
    async createVersion(snapshotId, validationId, label) {
      const snap = localDraftStore.getSnapshot(snapshotId)
      const report = localDraftStore.latestValidation(snapshotId)
      if (
        !snap ||
        !report ||
        report.id !== validationId ||
        report.status !== 'PASSED' ||
        report.contentHash !== snap.contentHash
      ) {
        throw new Error('Версию можно создать только из проверенного снимка.')
      }
      const version = localDraftStore.createVersion(snap, label)
      return { id: version.id, contentHash: version.contentHash }
    },
    async publishVersion(versionId) {
      localDraftStore.publishVersion(versionId)
    },
    async exportDocument(draftId) {
      const draft = localDraftStore.getDraft(draftId)
      if (!draft) throw new Error('Локальный черновик не найден.')
      return {
        format: 'slotlab-builder-graph-v1',
        provenance: 'local',
        graph: draft.graph,
        definition: draft.definition,
      }
    },
    async importDocument(payload, name) {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload))
        throw new Error('Некорректный файл импорта.')
      const graphUnknown = 'graph' in payload ? payload.graph : payload
      const parsed = parseGraphDocument(graphUnknown)
      if (!parsed.ok) throw new Error(parsed.diagnostics[0]?.message ?? 'Граф не прошёл проверку.')
      const compiled = await compileModelGraph({
        graph: parsed.document,
        expectedModelSchemaVersion: '1',
      })
      const draft = localDraftStore.createDraft(
        name,
        parsed.document,
        compiled.modelDefinition ?? null,
        compiled.semanticHash ?? null,
      )
      return toWorkspace(draft)
    },
  }
}

function toWorkspace(draft: ReturnType<typeof localDraftStore.createDraft>): WorkspaceDraft {
  return {
    model: { id: draft.modelId, name: draft.name },
    draft: {
      id: draft.draftId,
      model_id: draft.modelId,
      name: draft.name,
      revision: draft.revision,
      definition: draft.definition,
    },
    graph: draft.graph,
    provenance: 'local',
  }
}

export function latestOfflineDraft(): WorkspaceDraft | null {
  const drafts = localDraftStore.listDrafts()
  const last = drafts[drafts.length - 1]
  return last ? toWorkspace(last) : null
}

export type { BuilderGraphDocument }
