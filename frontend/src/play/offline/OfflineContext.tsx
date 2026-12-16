import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { probeServer } from './connectivity'
import { LocalEmulator } from './localEmulator'
import { offlineContext } from './offline-context'

const POLL_MS = 4000

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [offline, setOffline] = useState(false)
  const emulator = useMemo(() => new LocalEmulator(), [])

  useEffect(() => {
    let cancelled = false
    let timer = 0

    const tick = async () => {
      const ok = await probeServer()
      if (cancelled) return
      setOffline(!ok)
      setReady(true)
      timer = window.setTimeout(() => {
        void tick()
      }, POLL_MS)
    }

    void tick()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  const value = useMemo(() => ({ ready, offline, emulator }), [ready, offline, emulator])
  return <offlineContext.Provider value={value}>{children}</offlineContext.Provider>
}
