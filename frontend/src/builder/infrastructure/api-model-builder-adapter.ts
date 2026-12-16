import {
  apiJSON,
  parseAnalysis,
  parseCreatedFromTemplate,
  parseDraft,
  parsePublication,
  parseSnapshot,
  parseTemplates,
  parseValidation,
  parseVersion,
} from '../../api'
import type {
  ModelBuilderApplicationService,
  WorkspaceDraft,
} from '../application/model-builder-service'
import { compileModelGraph } from '../graph/graph-compiler'
import { graphFromDefinition } from '../graph/graph-from-definition'
import { isRecord, parseGraphDocument } from '../graph/graph-schema'

function graphFromDraft(definition: unknown, graphDocument: unknown, name: string) {
  const parsed = parseGraphDocument(graphDocument)
  if (parsed.ok) return parsed.document
  return graphFromDefinition(definition, name)
}

async function loadWorkspace(draftId: string): Promise<WorkspaceDraft> {
  const raw = await apiJSON(`/api/v1/drafts/${draftId}`)
  const draft = parseDraft(raw)
  const graph = graphFromDraft(draft.definition, draft.graph_document, draft.name)
  return {
    model: { id: draft.model_id, name: draft.name },
    draft,
    graph,
    provenance: 'api',
  }
}

export function createApiModelBuilderService(): ModelBuilderApplicationService {
  return {
    provenance: 'api',
    async listTemplates() {
      return parseTemplates(await apiJSON('/api/v1/templates'))
    },
    async createFromTemplate(name, templateId) {
      const created = parseCreatedFromTemplate(
        await apiJSON('/api/v1/models/from-template', {
          method: 'POST',
          body: JSON.stringify({ name: name.trim() || 'Моя модель', template_id: templateId }),
        }),
      )
      return loadWorkspace(created.draft.id)
    },
    loadDraft: loadWorkspace,
    async saveDraft(input) {
      const draft = parseDraft(
        await apiJSON(`/api/v1/drafts/${input.draftId}`, {
          method: 'PUT',
          body: JSON.stringify({
            expected_revision: input.expectedRevision,
            name: input.name,
            definition: input.definition ?? {},
            graph_document: input.graph,
          }),
        }),
      )
      return draft
    },
    compile(graph) {
      return compileModelGraph({ graph, expectedModelSchemaVersion: '1' })
    },
    async createSnapshot(draftId) {
      return parseSnapshot(await apiJSON(`/api/v1/drafts/${draftId}/snapshots`, { method: 'POST' }))
    },
    async validateSnapshot(snapshotId) {
      return parseValidation(
        await apiJSON(`/api/v1/snapshots/${snapshotId}/validate`, { method: 'POST' }),
      )
    },
    async analyzeSnapshot(snapshotId) {
      return parseAnalysis(
        await apiJSON(`/api/v1/snapshots/${snapshotId}/analyze`, { method: 'POST' }),
      )
    },
    async runMonteCarlo(input) {
      if (!input.versionId) {
        return {
          unavailable: true,
          reason: 'Monte Carlo в API-режиме запускается для опубликованной версии каталога.',
        }
      }
      const started = await apiJSON('/api/v1/simulations', {
        method: 'POST',
        body: JSON.stringify({
          version_id: input.versionId,
          seed: input.seed,
          trial_count: input.rounds,
        }),
      })
      if (!isRecord(started) || typeof started.mean_return_x !== 'string') {
        return { unavailable: true, reason: 'Симуляция не вернула empirical mean.' }
      }
      const mean = Number(started.mean_return_x)
      return {
        evidenceClass: 'EMPIRICAL',
        rounds: input.rounds,
        seed: input.seed,
        meanReturn: Number.isFinite(mean) ? mean : 0,
      }
    },
    async createVersion(snapshotId, validationId, label) {
      const version = parseVersion(
        await apiJSON(`/api/v1/snapshots/${snapshotId}/versions`, {
          method: 'POST',
          body: JSON.stringify({ validation_id: validationId, label }),
        }),
      )
      return { id: version.id, contentHash: version.content_hash }
    },
    async publishVersion(versionId) {
      parsePublication(await apiJSON(`/api/v1/versions/${versionId}/publish`, { method: 'POST' }))
    },
    async exportDocument(draftId) {
      const exported = await apiJSON(`/api/v1/drafts/${draftId}/export`)
      const workspace = await loadWorkspace(draftId)
      return { exported, graph: workspace.graph, format: 'slotlab-builder-graph-v1' }
    },
    async importDocument(payload, name) {
      if (!isRecord(payload)) throw new Error('Некорректный файл импорта.')
      const graphSource = payload.graph ?? (payload.schemaVersion === 1 ? payload : undefined)
      const parsed = graphSource ? parseGraphDocument(graphSource) : null
      let definition: unknown = payload.definition ?? payload
      if (
        isRecord(definition) &&
        'exported' in payload &&
        isRecord(payload.exported) &&
        payload.exported.definition
      ) {
        definition = payload.exported.definition
      }
      if (parsed?.ok) {
        const compiled = await compileModelGraph({
          graph: parsed.document,
          expectedModelSchemaVersion: '1',
        })
        if (compiled.ok && compiled.modelDefinition) definition = compiled.modelDefinition
      }
      const created = await apiJSON('/api/v1/imports', {
        method: 'POST',
        body: JSON.stringify({
          name,
          definition,
          format:
            typeof payload.format === 'string' && payload.format === 'slotlab-definition-export-v1'
              ? payload.format
              : '',
        }),
      })
      if (!isRecord(created) || !isRecord(created.draft) || typeof created.draft.id !== 'string') {
        throw new Error('Импорт не создал черновик.')
      }
      const workspace = await loadWorkspace(created.draft.id)
      if (parsed?.ok) {
        await this.saveDraft({
          draftId: workspace.draft.id,
          expectedRevision: workspace.draft.revision,
          name,
          graph: parsed.document,
          definition: isRecord(workspace.draft.definition) ? workspace.draft.definition : null,
          semanticHash: null,
        })
        return loadWorkspace(workspace.draft.id)
      }
      return workspace
    },
  }
}
