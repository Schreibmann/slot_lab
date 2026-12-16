import { type RefObject, useEffect, useRef, useState } from 'react'
import { SlotStage } from './engine/SlotStage'

/** Mounts a SlotStage into the host element for the component lifetime. */
export function useSlotStage(hostRef: RefObject<HTMLDivElement | null>): {
  stage: SlotStage | null
  error: string
} {
  const [stage, setStage] = useState<SlotStage | null>(null)
  const [error, setError] = useState('')
  const created = useRef<SlotStage | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    SlotStage.create(host, { reducedMotion: reduced, turbo: true })
      .then((s) => {
        if (cancelled) {
          s.destroy()
          return
        }
        created.current = s
        setStage(s)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Не удалось запустить графику')
      })
    return () => {
      cancelled = true
      created.current?.destroy()
      created.current = null
      setStage(null)
    }
  }, [hostRef])

  return { stage, error }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}
