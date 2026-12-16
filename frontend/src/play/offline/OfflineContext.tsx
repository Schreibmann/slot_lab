import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { probeServer } from './connectivity'
import { LocalEmulator } from './localEmulator'

const POLL_MS = 4000

type OfflineContextValue = {
  /** True once the first connectivity probe finished. */
  ready: boolean
  /** True when the lab API is unreachable — local emulator and local builder. */
  offline: boolean
  emulator: LocalEmulator
}

const OfflineContext = createContext<OfflineContextValue | null>(null)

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
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
}

export function useOfflineMode(): OfflineContextValue {
  const ctx = useContext(OfflineContext)
  if (!ctx) throw new Error('useOfflineMode requires OfflineProvider')
  return ctx
}
