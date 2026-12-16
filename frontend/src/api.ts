export type Template = {
  id: string
  label: string
  profile_id?: string
  mode?: string
}

export type Model = {
  id: string
  name: string
  created_at?: string
}

export type Draft = {
  id: string
  model_id: string
  name: string
  revision: number
  definition?: unknown
  graph_document?: unknown
  source_ref?: string
}

export type Snapshot = {
  id: string
  draft_id: string
  content_hash: string
  revision: number
}

export type ValidationReport = {
  id: string
  status: string
  messages?: string[]
}

export type AnalysisReport = {
  id: string
  algorithm: string
  evidence_class: string
  content_hash: string
  metrics: Record<string, unknown>
}

export type CompareResult = {
  same_model: boolean
  same_content_hash: boolean
  left_content_hash: string
  right_content_hash: string
  deltas: Record<string, string>
}

export type ModelVersion = {
  id: string
  model_id: string
  snapshot_id: string
  content_hash: string
  label: string
}

export type Publication = {
  id: string
  version_id: string
  model_id: string
  status: string
}

function token(): string {
  return sessionStorage.getItem('slotlab_gate_token') || ''
}

export function setToken(value: string): void {
  sessionStorage.setItem('slotlab_gate_token', value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireString(obj: Record<string, unknown>, key: string): string {
  const v = obj[key]
  if (typeof v !== 'string') {
    throw new Error(`missing string field ${key}`)
  }
  return v
}

function requireNumber(obj: Record<string, unknown>, key: string): number {
  const v = obj[key]
  if (typeof v !== 'number') {
    throw new Error(`missing number field ${key}`)
  }
  return v
}

export async function apiJSON(path: string, opts: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(opts.headers)
  if (!headers.has('Content-Type') && opts.body) {
    headers.set('Content-Type', 'application/json')
  }
  const t = token()
  if (t) headers.set('X-Lab-Token', t)
  const res = await fetch(path, { ...opts, headers })
  const data: unknown = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message =
      isRecord(data) && typeof data.error === 'string' ? data.error : res.statusText
    throw new Error(message)
  }
  return data
}

export function parseTemplates(data: unknown): Template[] {
  if (!isRecord(data) || !Array.isArray(data.items)) return []
  const out: Template[] = []
  for (const item of data.items) {
    if (!isRecord(item) || typeof item.id !== 'string') continue
    out.push({
      id: item.id,
      label: typeof item.label === 'string' ? item.label : item.id,
      profile_id: typeof item.profile_id === 'string' ? item.profile_id : undefined,
      mode: typeof item.mode === 'string' ? item.mode : undefined,
    })
  }
  return out
}

export function parseModel(data: unknown): Model {
  if (!isRecord(data)) throw new Error('invalid model')
  return {
    id: requireString(data, 'id'),
    name: requireString(data, 'name'),
    created_at: typeof data.created_at === 'string' ? data.created_at : undefined,
  }
}

export function parseDraft(data: unknown): Draft {
  if (!isRecord(data)) throw new Error('invalid draft')
  return {
    id: requireString(data, 'id'),
    model_id: requireString(data, 'model_id'),
    name: requireString(data, 'name'),
    revision: requireNumber(data, 'revision'),
    definition: data.definition,
    graph_document: data.graph_document,
    source_ref: typeof data.source_ref === 'string' ? data.source_ref : undefined,
  }
}

export function parseSnapshot(data: unknown): Snapshot {
  if (!isRecord(data)) throw new Error('invalid snapshot')
  return {
    id: requireString(data, 'id'),
    draft_id: requireString(data, 'draft_id'),
    content_hash: requireString(data, 'content_hash'),
    revision: requireNumber(data, 'revision'),
  }
}

export function parseValidation(data: unknown): ValidationReport {
  if (!isRecord(data)) throw new Error('invalid validation')
  const messages = Array.isArray(data.messages)
    ? data.messages.filter((m): m is string => typeof m === 'string')
    : undefined
  return {
    id: requireString(data, 'id'),
    status: requireString(data, 'status'),
    messages,
  }
}

export function parseAnalysis(data: unknown): AnalysisReport {
  if (!isRecord(data)) throw new Error('invalid analysis')
  const metrics = isRecord(data.metrics) ? data.metrics : {}
  return {
    id: requireString(data, 'id'),
    algorithm: requireString(data, 'algorithm'),
    evidence_class: requireString(data, 'evidence_class'),
    content_hash: requireString(data, 'content_hash'),
    metrics,
  }
}

export function parseCompare(data: unknown): CompareResult {
  if (!isRecord(data)) throw new Error('invalid compare')
  const deltasRaw = isRecord(data.deltas) ? data.deltas : {}
  const deltas: Record<string, string> = {}
  for (const [k, v] of Object.entries(deltasRaw)) {
    if (typeof v === 'string') deltas[k] = v
  }
  return {
    same_model: Boolean(data.same_model),
    same_content_hash: Boolean(data.same_content_hash),
    left_content_hash: typeof data.left_content_hash === 'string' ? data.left_content_hash : '',
    right_content_hash: typeof data.right_content_hash === 'string' ? data.right_content_hash : '',
    deltas,
  }
}

export function parseCreatedFromTemplate(data: unknown): { model: Model; draft: Draft } {
  if (!isRecord(data)) throw new Error('invalid create response')
  return {
    model: parseModel(data.model),
    draft: parseDraft(data.draft),
  }
}

export function parseVersion(data: unknown): ModelVersion {
  if (!isRecord(data)) throw new Error('invalid version')
  return {
    id: requireString(data, 'id'),
    model_id: requireString(data, 'model_id'),
    snapshot_id: requireString(data, 'snapshot_id'),
    content_hash: requireString(data, 'content_hash'),
    label: typeof data.label === 'string' ? data.label : '',
  }
}

export function parsePublication(data: unknown): Publication {
  if (!isRecord(data)) throw new Error('invalid publication')
  return {
    id: requireString(data, 'id'),
    version_id: requireString(data, 'version_id'),
    model_id: requireString(data, 'model_id'),
    status: requireString(data, 'status'),
  }
}
