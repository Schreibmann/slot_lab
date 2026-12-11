function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Probe whether the lab API is reachable via GET /api/health. */
export async function probeServer(timeoutMs = 2500): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
    if (!res.ok) return false
    const data: unknown = await res.json().catch(() => null)
    return isRecord(data) && data.status === 'ok'
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}
