/** Probe whether the lab API is reachable. */
export async function probeServer(timeoutMs = 2500): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch('/api/v1/catalog', {
      method: 'GET',
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    })
    return res.ok || res.status === 401 || res.status === 403
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}
