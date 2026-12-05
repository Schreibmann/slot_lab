import { useEffect, useRef, useState } from 'react'

/** Animates a displayed number toward `target`. */
export function useCountUp(target: number, durationMs: number, instant: boolean): number {
  const [value, setValue] = useState(target)
  const current = useRef(target)

  useEffect(() => {
    const from = current.current
    if (instant || from === target || durationMs <= 0) {
      current.current = target
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const k = 1 - Math.pow(1 - t, 3)
      const v = from + (target - from) * k
      current.current = v
      setValue(v)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs, instant])

  return value
}
