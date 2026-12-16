import { BlurFilter, Container, Graphics, Sprite } from 'pixi.js'
import { landingTarget, mod } from '../presentation'
import type { SymbolAtlas } from './SymbolAtlas'
import { ease, type TweenRunner } from './tween'

type ReelState = 'idle' | 'windup' | 'spinning' | 'stopping'

export type StopOptions = {
  delayMs: number
  /** Preferred deceleration time; coasting to the real stop index may take longer. */
  durationMs: number
  hurry: () => boolean
}

/** One reel column: masked sprite window over a circular strip, scrolling downward. */
export class ReelView extends Container {
  private readonly sprites: Sprite[] = []
  private readonly layer = new Container()
  private readonly blur = new BlurFilter({ strengthX: 0, strengthY: 0, quality: 2 })
  private strip: string[]
  private pos = 0
  private velocity = 0
  private state: ReelState = 'idle'
  private windupDone: Promise<void> = Promise.resolve()
  /** Cells per second at full spin — kept moderate so symbols stay readable. */
  maxVelocity = 13
  acceleration = 48
  motionBlur = true
  private atlas: SymbolAtlas
  private readonly rows: number
  private readonly cellW: number
  private readonly cellH: number
  private readonly runner: TweenRunner

  constructor(
    atlas: SymbolAtlas,
    strip: string[],
    rows: number,
    cellW: number,
    cellH: number,
    runner: TweenRunner,
  ) {
    super()
    this.atlas = atlas
    this.rows = rows
    this.cellW = cellW
    this.cellH = cellH
    this.runner = runner
    this.strip = strip.length > 0 ? strip : ['?']
    const mask = new Graphics().rect(0, 0, cellW, cellH * rows).fill({ color: 0xffffff })
    this.addChild(mask)
    this.layer.mask = mask
    this.addChild(this.layer)
    for (let i = 0; i < rows + 2; i++) {
      const sp = new Sprite()
      sp.anchor.set(0.5)
      sp.x = cellW / 2
      this.sprites.push(sp)
      this.layer.addChild(sp)
    }
    this.render()
  }

  setAtlas(atlas: SymbolAtlas): void {
    this.atlas = atlas
    this.render()
  }

  get isIdle(): boolean {
    return this.state === 'idle'
  }

  /** Show a stop instantly (no animation). */
  setStop(stop: number): void {
    this.state = 'idle'
    this.velocity = 0
    this.pos = mod(stop, this.strip.length)
    this.applyBlur(0)
    this.render()
  }

  startSpin(delayMs: number): void {
    if (this.state !== 'idle') return
    this.state = 'windup'
    this.windupDone = (async () => {
      if (delayMs > 0) await this.runner.delay(delayMs)
      const from = this.pos
      await this.runner.tween(
        140,
        (k) => {
          this.pos = from + 0.3 * k
          this.render()
        },
        ease.outQuad,
      ).done
      this.velocity = 2
      this.state = 'spinning'
    })()
  }

  /**
   * Stop on the server stop index without teleporting the strip.
   * Coasts along the real strip until the stop is close enough, then decelerates.
   */
  async stopAt(stop: number, opts: StopOptions): Promise<void> {
    await this.waitOrHurry(opts.delayMs, opts.hurry)
    await this.windupDone
    if (this.state === 'idle') {
      this.setStop(stop)
      return
    }

    const n = this.strip.length
    const stopIdx = mod(stop, n)
    const speed0 = Math.max(this.velocity, 3)
    this.state = 'stopping'

    // Distance needed for a smooth stop that starts at the current speed (linear decel: d = v·T/2).
    const preferMs = Math.max(280, opts.durationMs)
    const decelDist = Math.max(this.rows + 2, (speed0 * preferMs) / 1000 / 2)

    // Nearest valid landing at least decelDist ahead on the real strip — never re-seat/teleport.
    let target = landingTarget(this.pos, stopIdx, n, decelDist)
    const distance = this.pos - target

    // Coast at constant speed until only the deceleration distance remains.
    const coastDist = Math.max(0, distance - decelDist)
    if (coastDist > 0 && !opts.hurry()) {
      const coastMs = (coastDist / speed0) * 1000
      const coastFrom = this.pos
      const coast = this.runner.tween(
        coastMs,
        (k) => {
          if (opts.hurry()) coast.cancel()
          // Do not wrap mid-tween — wrapping would fight the lerp and look like a jump.
          this.pos = coastFrom - coastDist * k
          this.velocity = speed0
          this.applyBlur(speed0)
          this.render()
        },
        ease.linear,
      )
      await coast.done
    }

    // Final landing from wherever we are now — still on the continuous strip.
    const hurried = opts.hurry()
    target = landingTarget(this.pos, stopIdx, n, hurried ? 0.5 : Math.min(decelDist, this.rows + 1))
    const from = this.pos
    const d = Math.max(0.05, from - target)
    // outBack start slope ≈ 4.25; duration chosen so initial speed matches coast speed.
    // outCubic start slope = 3 (used when hurrying — no overshoot).
    const naturalMs = hurried ? (3000 * d) / speed0 : (4250 * d) / speed0
    const duration = hurried ? Math.min(Math.max(naturalMs, 120), 280) : Math.max(320, naturalMs)
    const blurFrom = Math.max(this.velocity, speed0)

    await this.runner.tween(
      duration,
      (k) => {
        const e = hurried ? ease.outCubic(k) : ease.outBack(k)
        this.pos = from + (target - from) * e
        this.velocity = blurFrom * Math.max(0, 1 - k)
        this.applyBlur(blurFrom * Math.max(0, 1 - k * 1.25))
        this.render()
      },
      ease.linear,
    ).done

    this.setStop(stop)
  }

  update(dtMs: number): void {
    if (this.state !== 'spinning') return
    const dt = dtMs / 1000
    this.velocity = Math.min(this.maxVelocity, this.velocity + this.acceleration * dt)
    this.pos -= this.velocity * dt
    this.normalizePos()
    this.applyBlur(this.velocity)
    this.render()
  }

  /** Visible sprite at a row; only meaningful when idle. */
  spriteAt(row: number): Sprite | undefined {
    return this.sprites[row + 1]
  }

  setDimmed(keepRows: Set<number> | null): void {
    for (let row = 0; row < this.rows; row++) {
      const sp = this.spriteAt(row)
      if (sp) sp.alpha = keepRows === null || keepRows.has(row) ? 1 : 0.32
    }
  }

  /** Keep pos bounded without changing which symbols are visible (add/remove full strip loops). */
  private normalizePos(): void {
    const n = this.strip.length
    if (n <= 0) return
    if (this.pos < -n * 4) this.pos += n * 8
    if (this.pos > n * 4) this.pos -= n * 8
  }

  private async waitOrHurry(ms: number, hurry: () => boolean): Promise<void> {
    if (ms <= 0 || hurry()) return
    const handle = this.runner.tween(ms, () => {
      if (hurry()) handle.cancel()
    })
    await handle.done
  }

  private applyBlur(velocity: number): void {
    // Mild blur only — heavy blur hides the strip and makes landings look like a redraw.
    const strength = this.motionBlur ? Math.min(5, velocity * 0.32) : 0
    if (strength < 0.4) {
      if (this.layer.filters) this.layer.filters = null
      return
    }
    this.blur.strengthX = 0
    this.blur.strengthY = strength
    if (!this.layer.filters) this.layer.filters = [this.blur]
  }

  private render(): void {
    const n = this.strip.length
    const base = Math.floor(this.pos)
    const frac = this.pos - base
    const size = Math.min(this.cellW, this.cellH) * 0.86
    for (let i = 0; i < this.sprites.length; i++) {
      const k = i - 1
      const sp = this.sprites[i]
      sp.texture = this.atlas.get(this.strip[mod(base + k, n)])
      sp.width = size
      sp.height = size
      sp.y = (k - frac) * this.cellH + this.cellH / 2
    }
  }
}
