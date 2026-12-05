export type Ease = (t: number) => number

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  outBack: (t: number) => {
    const c1 = 1.25
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
  },
  outElastic: (t: number) => {
    if (t === 0 || t === 1) return t
    const c4 = (2 * Math.PI) / 3
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1
  },
} satisfies Record<string, Ease>

type Job = {
  elapsed: number
  duration: number
  ease: Ease
  onUpdate: (k: number) => void
  resolve: () => void
  cancelled: boolean
}

export type TweenHandle = {
  done: Promise<void>
  cancel: () => void
}

/** Ticker-driven tween runner; advance with update(dtMs). */
export class TweenRunner {
  private jobs: Job[] = []
  timeScale = 1

  tween(duration: number, onUpdate: (k: number) => void, easing: Ease = ease.outQuad): TweenHandle {
    let resolveFn: () => void = () => {}
    const done = new Promise<void>((resolve) => {
      resolveFn = resolve
    })
    const job: Job = {
      elapsed: 0,
      duration: Math.max(0, duration),
      ease: easing,
      onUpdate,
      resolve: resolveFn,
      cancelled: false,
    }
    if (job.duration === 0) {
      onUpdate(1)
      resolveFn()
    } else {
      this.jobs.push(job)
    }
    return {
      done,
      cancel: () => {
        if (job.cancelled) return
        job.cancelled = true
        job.resolve()
      },
    }
  }

  delay(ms: number): Promise<void> {
    return this.tween(ms, () => {}).done
  }

  update(dtMs: number): void {
    if (this.jobs.length === 0) return
    const dt = dtMs * this.timeScale
    const finished: Job[] = []
    for (const job of this.jobs) {
      if (job.cancelled) {
        finished.push(job)
        continue
      }
      job.elapsed += dt
      const t = Math.min(1, job.elapsed / job.duration)
      job.onUpdate(job.ease(t))
      if (t >= 1) finished.push(job)
    }
    if (finished.length === 0) return
    this.jobs = this.jobs.filter((j) => !finished.includes(j))
    for (const job of finished) {
      if (!job.cancelled) job.resolve()
    }
  }

  clear(): void {
    const jobs = this.jobs
    this.jobs = []
    for (const job of jobs) {
      job.cancelled = true
      job.resolve()
    }
  }
}

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k
}
