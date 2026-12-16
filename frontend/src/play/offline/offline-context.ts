import { createContext } from 'react'
import type { LocalEmulator } from './localEmulator'

export type OfflineContextValue = {
  /** True once the first connectivity probe finished. */
  ready: boolean
  /** True when the lab API is unreachable — local emulator and local builder. */
  offline: boolean
  emulator: LocalEmulator
}

export const offlineContext = createContext<OfflineContextValue | null>(null)
