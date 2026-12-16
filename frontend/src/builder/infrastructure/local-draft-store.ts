import { type BuilderGraphDocument, isRecord, parseGraphDocument } from '../graph/graph-schema'

const STORE_KEY = 'slotlab.builder.v1'
const LAST_DRAFT_KEY = 'slotlab.builder.lastDraftId'
const STORE_VERSION = 1

export type LocalDraftRecord = {
  draftId: string
  modelId: string
  name: string
  revision: number
  graph: BuilderGraphDocument
  definition: Record<string, unknown> | null
  semanticHash: string | null
  provenance: 'local'
  updatedAt: string
}

export type LocalSnapshotRecord = {
  id: string
  draftId: string
  revision: number
  definition: Record<string, unknown>
  contentHash: string
  graph: BuilderGraphDocument
}

export type LocalValidationRecord = {
  id: string
  snapshotId: string
  contentHash: string
  status: 'PASSED' | 'FAILED'
  messages: string[]
}

export type LocalVersionRecord = {
  id: string
  modelId: string
  snapshotId: string
  contentHash: string
  label: string
  definition: Record<string, unknown>
  published: boolean
  kind: 'local-demo'
}

type StoreShape = {
  version: number
  drafts: LocalDraftRecord[]
  snapshots: LocalSnapshotRecord[]
  validations: LocalValidationRecord[]
  versions: LocalVersionRecord[]
}

function emptyStore(): StoreShape {
  return { version: STORE_VERSION, drafts: [], snapshots: [], validations: [], versions: [] }
}

function readStore(): StoreShape {
  if (typeof localStorage === 'undefined') return emptyStore()
  const raw = localStorage.getItem(STORE_KEY)
  if (!raw) return emptyStore()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== STORE_VERSION) return emptyStore()
    return {
      version: STORE_VERSION,
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts.filter(isDraft) : [],
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots.filter(isSnapshot) : [],
      validations: Array.isArray(parsed.validations) ? parsed.validations.filter(isValidation) : [],
      versions: Array.isArray(parsed.versions) ? parsed.versions.filter(isVersion) : [],
    }
  } catch {
    return emptyStore()
  }
}

function writeStore(store: StoreShape): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORE_KEY, JSON.stringify(store))
}

function isDraft(value: unknown): value is LocalDraftRecord {
  if (!isRecord(value) || typeof value.draftId !== 'string' || typeof value.modelId !== 'string')
    return false
  const graph = parseGraphDocument(value.graph)
  return graph.ok && typeof value.revision === 'number' && typeof value.name === 'string'
}

function isSnapshot(value: unknown): value is LocalSnapshotRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.draftId === 'string' &&
    isRecord(value.definition)
  )
}

function isValidation(value: unknown): value is LocalValidationRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.status === 'PASSED' || value.status === 'FAILED')
  )
}

function isVersion(value: unknown): value is LocalVersionRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isRecord(value.definition) &&
    value.kind === 'local-demo'
  )
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return `${prefix}-${crypto.randomUUID()}`
  return `${prefix}-${Date.now().toString(36)}`
}

export const localDraftStore = {
  listDrafts(): LocalDraftRecord[] {
    return readStore().drafts.slice()
  },
  getDraft(draftId: string): LocalDraftRecord | null {
    return readStore().drafts.find((d) => d.draftId === draftId) ?? null
  },
  saveDraft(
    input: Omit<LocalDraftRecord, 'updatedAt' | 'provenance'> & { expectedRevision?: number },
  ): LocalDraftRecord {
    const store = readStore()
    const existing = store.drafts.find((d) => d.draftId === input.draftId)
    if (
      existing &&
      input.expectedRevision !== undefined &&
      existing.revision !== input.expectedRevision
    ) {
      throw new Error('Конфликт ревизии локального черновика.')
    }
    const record: LocalDraftRecord = {
      draftId: input.draftId,
      modelId: input.modelId,
      name: input.name,
      revision: existing ? existing.revision + 1 : 1,
      graph: input.graph,
      definition: input.definition,
      semanticHash: input.semanticHash,
      provenance: 'local',
      updatedAt: new Date().toISOString(),
    }
    store.drafts = existing
      ? store.drafts.map((d) => (d.draftId === record.draftId ? record : d))
      : [...store.drafts, record]
    writeStore(store)
    return record
  },
  createDraft(
    name: string,
    graph: BuilderGraphDocument,
    definition: Record<string, unknown> | null,
    hash: string | null,
  ): LocalDraftRecord {
    return this.saveDraft({
      draftId: newId('local-draft'),
      modelId: newId('local-model'),
      name,
      revision: 0,
      graph,
      definition,
      semanticHash: hash,
    })
  },
  saveSnapshot(
    draft: LocalDraftRecord,
    definition: Record<string, unknown>,
    hash: string,
  ): LocalSnapshotRecord {
    const store = readStore()
    const snap: LocalSnapshotRecord = {
      id: newId('local-snap'),
      draftId: draft.draftId,
      revision: draft.revision,
      definition,
      contentHash: hash,
      graph: draft.graph,
    }
    store.snapshots.push(snap)
    writeStore(store)
    return snap
  },
  saveValidation(
    snapshot: LocalSnapshotRecord,
    status: 'PASSED' | 'FAILED',
    messages: string[],
  ): LocalValidationRecord {
    const store = readStore()
    const report: LocalValidationRecord = {
      id: newId('local-val'),
      snapshotId: snapshot.id,
      contentHash: snapshot.contentHash,
      status,
      messages,
    }
    store.validations.push(report)
    writeStore(store)
    return report
  },
  latestValidation(snapshotId: string): LocalValidationRecord | null {
    const items = readStore().validations.filter((v) => v.snapshotId === snapshotId)
    return items[items.length - 1] ?? null
  },
  getSnapshot(id: string): LocalSnapshotRecord | null {
    return readStore().snapshots.find((s) => s.id === id) ?? null
  },
  createVersion(snapshot: LocalSnapshotRecord, label: string): LocalVersionRecord {
    const store = readStore()
    const version: LocalVersionRecord = {
      id: newId('local-ver'),
      modelId:
        store.drafts.find((d) => d.draftId === snapshot.draftId)?.modelId ?? newId('local-model'),
      snapshotId: snapshot.id,
      contentHash: snapshot.contentHash,
      label,
      definition: snapshot.definition,
      published: false,
      kind: 'local-demo',
    }
    store.versions.push(version)
    writeStore(store)
    return version
  },
  publishVersion(versionId: string): LocalVersionRecord {
    const store = readStore()
    const version = store.versions.find((v) => v.id === versionId)
    if (!version) throw new Error('Локальная версия не найдена.')
    version.published = true
    writeStore(store)
    return version
  },
  listPublishedVersions(): LocalVersionRecord[] {
    return readStore().versions.filter((v) => v.published)
  },
  getVersion(id: string): LocalVersionRecord | null {
    return readStore().versions.find((v) => v.id === id) ?? null
  },
  listLocalPreviews(): LocalSnapshotRecord[] {
    return readStore().snapshots.slice()
  },
  rememberLastDraft(draftId: string): void {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(LAST_DRAFT_KEY, draftId)
  },
  lastDraftId(): string | null {
    if (typeof localStorage === 'undefined') return null
    return localStorage.getItem(LAST_DRAFT_KEY)
  },
}
