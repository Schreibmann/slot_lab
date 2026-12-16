import { errorDiag, type BuilderDiagnostic } from './diagnostics'
import { GRAPH_SCHEMA_VERSION, isRecord, parseGraphDocument, type BuilderGraphDocument, type GraphParseResult } from './graph-schema'

export function migrateGraphDocument(input: unknown, rawBytes?: number): GraphParseResult {
  if (!isRecord(input)) {
    return parseGraphDocument(input, rawBytes)
  }
  if (input.schemaVersion === GRAPH_SCHEMA_VERSION) {
    return parseGraphDocument(input, rawBytes)
  }
  const diagnostics: BuilderDiagnostic[] = [
    errorDiag('GRAPH_SCHEMA_VERSION', 'Неподдерживаемая версия схемы графа. Явная миграция недоступна.'),
  ]
  return { ok: false, diagnostics }
}

export function assertMigratedDocument(result: GraphParseResult): BuilderGraphDocument | null {
  return result.ok ? result.document : null
}
