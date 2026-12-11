import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { probeServer } from './connectivity'
import { LocalEmulator } from './localEmulator'

type OfflineContextValue = {
  /** True once the connectivity probe finished. */
  ready: boolean
  /** True when the lab API is unreachable — emulator-only shell. */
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
    probeServer().then((ok) => {
      if (!cancelled) {
        setOffline(!ok)
        setReady(true)
      }
    })
    return () => {
      cancelled = true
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
