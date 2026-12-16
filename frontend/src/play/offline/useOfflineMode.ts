import { useContext } from 'react'
import { type OfflineContextValue, offlineContext } from './offline-context'

export function useOfflineMode(): OfflineContextValue {
  const ctx = useContext(offlineContext)
  if (!ctx) throw new Error('useOfflineMode requires OfflineProvider')
  return ctx
}
