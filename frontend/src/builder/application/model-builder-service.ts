import type { AnalysisReport, Draft, Model, Snapshot, Template, ValidationReport } from '../../api'
import type { CompileGraphResult } from '../graph/graph-compiler'
import type { BuilderGraphDocument } from '../graph/graph-schema'

export type SaveState = 'CLEAN' | 'DIRTY' | 'SAVING' | 'SAVED' | 'SAVE_ERROR' | 'CONFLICT'

export type WorkspaceDraft = {
  model: Model
  draft: Draft
  graph: BuilderGraphDocument
  provenance: 'api' | 'local'
}

export type ModelBuilderApplicationService = {
  provenance: 'api' | 'local'
  listTemplates(): Promise<Template[]>
  createFromTemplate(name: string, templateId: string): Promise<WorkspaceDraft>
  loadDraft(draftId: string): Promise<WorkspaceDraft>
  saveDraft(input: {
    draftId: string
    expectedRevision: number
    name: string
    graph: BuilderGraphDocument
    definition: Record<string, unknown> | null
    semanticHash: string | null
  }): Promise<Draft>
  compile(graph: BuilderGraphDocument): Promise<CompileGraphResult>
  createSnapshot(draftId: string): Promise<Snapshot>
  validateSnapshot(snapshotId: string): Promise<ValidationReport>
  analyzeSnapshot(
    snapshotId: string,
  ): Promise<AnalysisReport | { unavailable: true; reason: string }>
  runMonteCarlo(input: {
    definition: Record<string, unknown>
    seed: number
    rounds: number
    versionId?: string
  }): Promise<
    | { evidenceClass: 'EMPIRICAL'; rounds: number; seed: number; meanReturn: number }
    | { unavailable: true; reason: string }
  >
  createVersion(
    snapshotId: string,
    validationId: string,
    label: string,
  ): Promise<{ id: string; contentHash: string }>
  publishVersion(versionId: string): Promise<void>
  exportDocument(draftId: string): Promise<unknown>
  importDocument(payload: unknown, name: string): Promise<WorkspaceDraft>
}
