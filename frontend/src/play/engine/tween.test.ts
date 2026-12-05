import { describe, expect, it } from 'vitest'
import { ease, TweenRunner } from './tween'

describe('TweenRunner', () => {
  it('advances with update() and resolves at the end', async () => {
    const runner = new TweenRunner()
    const seen: number[] = []
    const handle = runner.tween(100, (k) => seen.push(k), ease.linear)
    runner.update(50)
    runner.update(60)
    await handle.done
    expect(seen).toEqual([0.5, 1])
  })

  it('cancel() resolves without further updates', async () => {
    const runner = new TweenRunner()
    let calls = 0
    const handle = runner.tween(100, () => calls++)
    handle.cancel()
    runner.update(200)
    await handle.done
    expect(calls).toBe(0)
  })

  it('zero duration completes synchronously', () => {
    const runner = new TweenRunner()
    let last = -1
    runner.tween(0, (k) => (last = k))
    expect(last).toBe(1)
  })

  it('clear() resolves pending tweens', async () => {
    const runner = new TweenRunner()
    const done = runner.delay(1000)
    runner.clear()
    await expect(done).resolves.toBeUndefined()
  })
})

describe('ease', () => {
  it('starts at 0 and ends at 1', () => {
    for (const fn of Object.values(ease)) {
      expect(fn(0)).toBeCloseTo(0, 6)
      expect(fn(1)).toBeCloseTo(1, 6)
    }
  })

  it('outBack overshoots past 1', () => {
    const peak = Math.max(...Array.from({ length: 50 }, (_, i) => ease.outBack(i / 50)))
    expect(peak).toBeGreaterThan(1)
  })
})
