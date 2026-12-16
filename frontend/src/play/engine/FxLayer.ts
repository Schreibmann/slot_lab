import { Container, Graphics, Sprite, Text, type TextStyleOptions, Texture } from 'pixi.js'
import { type Cell, formatVC, type WinTier } from '../presentation'
import { cellCenter, type StageLayout } from './layout'
import { ease, type TweenRunner } from './tween'

type Coin = { sprite: Sprite; vx: number; vy: number; spin: number; life: number }

const MAX_COINS = 320

const TIER_TITLE: Record<WinTier, string> = {
  none: '',
  win: 'ВЫИГРЫШ',
  big: 'КРУПНЫЙ ВЫИГРЫШ',
  mega: 'МЕГА ВЫИГРЫШ',
  epic: 'ЭПИЧЕСКИЙ ВЫИГРЫШ',
}

const TITLE_STYLE: TextStyleOptions = {
  fontFamily: 'Arial Black, Segoe UI, sans-serif',
  fontWeight: '900',
  fill: 0xffd23a,
  stroke: { color: 0x5a2a00, width: 7 },
  dropShadow: { color: 0x000000, alpha: 0.7, blur: 8, distance: 4, angle: Math.PI / 2 },
  align: 'center',
}

/** Overlays: scatter rings, banners, big-win plaque, coin fountain, FS counter. */
export class FxLayer extends Container {
  private layout: StageLayout | null = null
  private readonly rings = new Graphics()
  private readonly overlay = new Container()
  private readonly coinLayer = new Container()
  private readonly fsPlaque = new Container()
  private readonly fsText: Text
  private readonly fsBg = new Graphics()
  private readonly dim = new Graphics()
  private coins: Coin[] = []
  private coinTexture: Texture = Texture.EMPTY
  private coinRate = 0
  private coinDebt = 0
  reducedMotion = false
  private readonly runner: TweenRunner

  constructor(runner: TweenRunner) {
    super()
    this.runner = runner
    this.fsText = new Text({
      text: '',
      style: {
        fontFamily: 'Segoe UI, Arial, sans-serif',
        fontSize: 22,
        fontWeight: '700',
        fill: 0xfff3b0,
      },
    })
    this.fsText.anchor.set(0.5)
    this.fsPlaque.visible = false
    this.dim.visible = false
    this.addChild(this.rings, this.fsPlaque, this.dim, this.coinLayer, this.overlay)
  }

  configure(layout: StageLayout, coinTexture: Texture): void {
    this.layout = layout
    this.coinTexture = coinTexture
    this.fsPlaque.removeChildren()
    this.fsPlaque.addChild(this.fsBg, this.fsText)
    this.fsPlaque.position.set(layout.width / 2, layout.padTop / 2)
    const bleed = 4000
    this.dim
      .clear()
      .rect(-bleed, -bleed, layout.width + bleed * 2, layout.height + bleed * 2)
      .fill({ color: 0x000000, alpha: 0.5 })
    this.clear()
  }

  clear(): void {
    this.rings.clear()
    this.overlay.removeChildren().forEach((c) => {
      c.destroy({ children: true })
    })
    this.dim.visible = false
    this.coinRate = 0
  }

  setFreeSpins(text: string | null): void {
    this.fsPlaque.visible = text !== null
    this.fsText.text = text ?? ''
    if (text === null || !this.layout) return
    const maxW = this.layout.width - 24
    this.fsText.scale.set(1)
    if (this.fsText.width > maxW - 32) this.fsText.scale.set((maxW - 32) / this.fsText.width)
    const w = Math.min(maxW, this.fsText.width + 40)
    const h = 38
    this.fsBg
      .clear()
      .roundRect(-w / 2, -h / 2, w, h, 19)
      .fill({ color: 0x0b1020, alpha: 0.92 })
      .stroke({ width: 3, color: 0xd79a1e })
  }

  async scatterPulse(cells: Cell[], durationMs: number): Promise<void> {
    const layout = this.layout
    if (!layout || cells.length === 0) return
    await this.runner.tween(
      durationMs,
      (k) => {
        this.rings.clear()
        const phase = (k * 3) % 1
        for (const c of cells) {
          const p = cellCenter(layout, c.col, c.row)
          const r = layout.cell * (0.36 + 0.16 * phase)
          this.rings
            .circle(p.x, p.y, r)
            .stroke({ width: 6, color: 0x5fd7ff, alpha: 0.9 * (1 - phase) })
          this.rings
            .circle(p.x, p.y, layout.cell * 0.4)
            .stroke({ width: 3, color: 0xd9fbff, alpha: 0.7 })
        }
      },
      ease.linear,
    ).done
    this.rings.clear()
  }

  /** Centered plaque with title/subtitle; resolves after hold (or immediately when hurried). */
  async banner(
    title: string,
    subtitle: string,
    holdMs: number,
    hurry: () => boolean,
  ): Promise<void> {
    const layout = this.layout
    if (!layout) return
    const { root } = this.makePlaque(title, subtitle, 40)
    this.overlay.addChild(root)
    this.dim.visible = true
    await this.runner.tween(
      this.reducedMotion ? 1 : 260,
      (k) => {
        root.alpha = Math.min(1, k)
        root.scale.set(0.6 + 0.4 * k)
        this.dim.alpha = Math.min(1, k)
      },
      ease.outBack,
    ).done
    await this.holdOrHurry(holdMs, hurry)
    await this.runner.tween(this.reducedMotion ? 1 : 200, (k) => {
      root.alpha = 1 - k
      this.dim.alpha = 1 - k
    }).done
    this.dim.visible = false
    if (!root.destroyed) root.destroy({ children: true })
  }

  /** Big-win plaque with count-up amount and coin fountain. */
  async bigWin(
    amount: number,
    tier: WinTier,
    durationMs: number,
    hurry: () => boolean,
  ): Promise<void> {
    const layout = this.layout
    if (!layout || tier === 'none' || tier === 'win') return
    const { root, sub: amountText } = this.makePlaque(
      TIER_TITLE[tier],
      formatVC(0),
      tier === 'epic' ? 46 : 40,
    )
    this.overlay.addChild(root)
    this.dim.visible = true
    this.dim.alpha = 1
    this.coinRate = this.reducedMotion ? 0 : tier === 'epic' ? 90 : tier === 'mega' ? 70 : 50
    root.scale.set(0.5)
    const intro = this.runner.tween(300, (k) => root.scale.set(0.5 + 0.5 * k), ease.outBack).done
    const countUp = this.runner.tween(
      Math.max(1, durationMs),
      (k) => {
        amountText.text = `${formatVC(amount * k)} VC`
        if (hurry()) countUp.cancel()
      },
      ease.outCubic,
    )
    await intro
    await countUp.done
    amountText.text = `${formatVC(amount)} VC`
    await this.holdOrHurry(900, hurry)
    this.coinRate = 0
    await this.runner.tween(220, (k) => {
      root.alpha = 1 - k
      this.dim.alpha = 1 - k
    }).done
    this.dim.visible = false
    if (!root.destroyed) root.destroy({ children: true })
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000
    if (this.coinRate > 0) {
      this.coinDebt += this.coinRate * dt
      const n = Math.floor(this.coinDebt)
      if (n > 0) {
        this.coinDebt -= n
        this.burst(n)
      }
    }
    if (this.coins.length === 0) return
    const floor = this.layout ? this.layout.height + 60 : 1000
    const alive: Coin[] = []
    for (const c of this.coins) {
      c.vy += 900 * dt
      c.sprite.x += c.vx * dt
      c.sprite.y += c.vy * dt
      c.life += dt
      c.sprite.scale.x = Math.cos(c.life * c.spin) * 0.55
      if (c.sprite.y < floor) alive.push(c)
      else c.sprite.destroy()
    }
    this.coins = alive
  }

  private burst(count: number): void {
    const layout = this.layout
    if (!layout || this.coinTexture === Texture.EMPTY) return
    const room = Math.max(0, MAX_COINS - this.coins.length)
    for (let i = 0; i < Math.min(count, room); i++) {
      const sprite = new Sprite(this.coinTexture)
      sprite.anchor.set(0.5)
      sprite.scale.set(0.55)
      sprite.position.set(layout.width / 2 + (Math.random() - 0.5) * 80, layout.height * 0.55)
      this.coinLayer.addChild(sprite)
      this.coins.push({
        sprite,
        vx: (Math.random() - 0.5) * 700,
        vy: -500 - Math.random() * 520,
        spin: 6 + Math.random() * 8,
        life: Math.random() * 3,
      })
    }
  }

  private makePlaque(
    title: string,
    subtitle: string,
    titleSize: number,
  ): { root: Container; sub: Text } {
    const layout = this.layout
    const root = new Container()
    const sub = new Text({
      text: subtitle,
      style: {
        ...TITLE_STYLE,
        fontSize: Math.round(titleSize * 0.9),
        fill: 0xffffff,
        stroke: { color: 0x05070b, width: 6 },
      },
    })
    if (!layout) return { root, sub }
    root.position.set(layout.width / 2, layout.reelsTop + layout.reelsHeight / 2)
    const titleText = new Text({ text: title, style: { ...TITLE_STYLE, fontSize: titleSize } })
    titleText.anchor.set(0.5)
    titleText.y = -26
    sub.anchor.set(0.5)
    sub.y = 30
    const w = Math.min(layout.width - 30, Math.max(titleText.width, sub.width, 260) + 80)
    const fit = w - 44
    if (titleText.width > fit) titleText.scale.set(fit / titleText.width)
    const h = 140
    const plate = new Graphics()
      .roundRect(-w / 2, -h / 2, w, h, 22)
      .fill({ color: 0x0b1020, alpha: 0.95 })
      .stroke({ width: 5, color: 0xd79a1e })
    root.addChild(plate, titleText, sub)
    return { root, sub }
  }

  private async holdOrHurry(ms: number, hurry: () => boolean): Promise<void> {
    if (ms <= 0 || hurry()) return
    const handle = this.runner.tween(ms, () => {
      if (hurry()) handle.cancel()
    })
    await handle.done
  }
}
