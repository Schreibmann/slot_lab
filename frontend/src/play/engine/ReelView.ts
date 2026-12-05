import { BlurFilter, Container, Graphics, Sprite } from 'pixi.js'
import { mod } from '../presentation'
import type { SymbolAtlas } from './SymbolAtlas'
import { ease, type TweenRunner } from './tween'

type ReelState = 'idle' | 'windup' | 'spinning' | 'stopping'

/** outBack derivative at t=0: used to match the landing tween to the current speed. */
const OUT_BACK_START_SLOPE = 4.25

export type StopOptions = {
  delayMs: number
  durationMs: number
  hurry: () => boolean
}

/** One reel column: masked sprite window over a circular strip, scrolling downward. */
export class ReelView extends Container {
  private readonly sprites: Sprite[] = []
  private readonly layer = new Container()
  private readonly blur = new BlurFilter({ strengthX: 0, strengthY: 0, quality: 4 })
  private strip: string[]
  private pos = 0
  private velocity = 0
  private state: ReelState = 'idle'
  private windupDone: Promise<void> = Promise.resolve()
  maxVelocity = 24
  acceleration = 110
  motionBlur = true
  private atlas: SymbolAtlas
  private readonly rows: number
  private readonly cellW: number
  private readonly cellH: number
  private readonly runner: TweenRunner

  constructor(atlas: SymbolAtlas, strip: string[], rows: number, cellW: number, cellH: number, runner: TweenRunner) {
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

  async stopAt(stop: number, opts: StopOptions): Promise<void> {
    await this.waitOrHurry(opts.delayMs, opts.hurry)
    await this.windupDone
    if (this.state === 'idle') {
      this.setStop(stop)
      return
    }
    const n = this.strip.length
    const hurried = opts.hurry()
    const duration = hurried ? Math.min(opts.durationMs, 220) : opts.durationMs
    const speed = Math.max(this.velocity, 8)
    const travel = Math.max(this.rows + 1, Math.ceil((speed * duration) / 1000 / OUT_BACK_START_SLOPE))
    const frac = this.pos - Math.floor(this.pos)
    const target = mod(stop, n) + n
    // Re-seat the strip while blurred so the landing distance stays short.
    this.pos = target + travel + frac
    this.state = 'stopping'
    const from = this.pos
    const blurFrom = this.velocity
    await this.runner.tween(
      duration,
      (k) => {
        this.pos = from + (target - from) * k
        this.applyBlur(blurFrom * Math.max(0, 1 - k * 1.6))
        this.render()
      },
      ease.outBack,
    ).done
    this.setStop(stop)
  }

  update(dtMs: number): void {
    if (this.state !== 'spinning') return
    const dt = dtMs / 1000
    this.velocity = Math.min(this.maxVelocity, this.velocity + this.acceleration * dt)
    this.pos -= this.velocity * dt
    if (this.pos < -this.strip.length * 4) this.pos += this.strip.length * 8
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

  private async waitOrHurry(ms: number, hurry: () => boolean): Promise<void> {
    if (ms <= 0 || hurry()) return
    const handle = this.runner.tween(ms, () => {
      if (hurry()) handle.cancel()
    })
    await handle.done
  }

  private applyBlur(velocity: number): void {
    const strength = this.motionBlur ? Math.min(14, velocity * 0.55) : 0
    if (strength < 0.5) {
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
