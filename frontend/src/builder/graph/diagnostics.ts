export type DiagnosticSeverity = 'ERROR' | 'WARNING' | 'INFO'

export type BuilderDiagnostic = {
  code: string
  severity: DiagnosticSeverity
  message: string
  nodeId?: string
  edgeId?: string
  fieldPath?: string
  relatedNodeIds?: readonly string[]
  documentationKey?: string
}

export function errorDiag(
  code: string,
  message: string,
  extra: Omit<BuilderDiagnostic, 'code' | 'severity' | 'message'> = {},
): BuilderDiagnostic {
  return { code, severity: 'ERROR', message, ...extra }
}

export function warningDiag(
  code: string,
  message: string,
  extra: Omit<BuilderDiagnostic, 'code' | 'severity' | 'message'> = {},
): BuilderDiagnostic {
  return { code, severity: 'WARNING', message, ...extra }
}

export function infoDiag(
  code: string,
  message: string,
  extra: Omit<BuilderDiagnostic, 'code' | 'severity' | 'message'> = {},
): BuilderDiagnostic {
  return { code, severity: 'INFO', message, ...extra }
}

export function sortDiagnostics(items: BuilderDiagnostic[]): BuilderDiagnostic[] {
  const rank: Record<DiagnosticSeverity, number> = { ERROR: 0, WARNING: 1, INFO: 2 }
  return items.slice().sort((a, b) => {
    const sev = rank[a.severity] - rank[b.severity]
    if (sev !== 0) return sev
    const code = a.code.localeCompare(b.code)
    if (code !== 0) return code
    const node = (a.nodeId ?? '').localeCompare(b.nodeId ?? '')
    if (node !== 0) return node
    return (a.edgeId ?? '').localeCompare(b.edgeId ?? '')
  })
}
