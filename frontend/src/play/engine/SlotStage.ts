import 'pixi.js/unsafe-eval'
import { Application, Container, Sprite, type Texture, type Ticker } from 'pixi.js'
import { type Presentation, type SpinData, scatterCells, type WinTier } from '../presentation'
import { FxLayer } from './FxLayer'
import { computeLayout, reelX, type StageLayout } from './layout'
import { ReelView } from './ReelView'
import { SymbolAtlas, svgTexture } from './SymbolAtlas'
import { cabinetSvg, reelShadeSvg } from './symbols'
import { TweenRunner } from './tween'
import { WinPresenter } from './WinPresenter'

export type StageOptions = {
  turbo?: boolean
  reducedMotion?: boolean
  /** Offline / phone shell: gold frame only, full-width reels, faster spin. */
  compact?: boolean
}

const RASTER_SCALE = 2

/** Pixi scene: cabinet, three reels, win lines and effects. Server results drive every landing. */
export class SlotStage {
  private readonly runner = new TweenRunner()
  private readonly world = new Container()
  private readonly cabinetLayer = new Container()
  private readonly reelLayer = new Container()
  private readonly wins: WinPresenter
  private readonly fx: FxLayer
  private reels: ReelView[] = []
  private atlas: SymbolAtlas | null = null
  private ownTextures: Texture[] = []
  private layout: StageLayout | null = null
  private presentation: Presentation | null = null
  private hurried = false
  private destroyed = false
  private readonly tick = (ticker: Ticker) => this.update(ticker.deltaMS)
  private readonly resizeObserver: ResizeObserver
  private turbo: boolean
  private reduced: boolean
  private compact: boolean
  private readonly app: Application
  private readonly host: HTMLElement
  private resizeTimer = 0
  private readonly onVisibility = () => {
    if (this.destroyed) return
    if (document.hidden) this.app.ticker.stop()
    else this.app.ticker.start()
  }

  private constructor(app: Application, host: HTMLElement, opts: StageOptions) {
    this.app = app
    this.host = host
    this.turbo = opts.turbo ?? true
    this.reduced = opts.reducedMotion ?? false
    this.compact = opts.compact ?? false
    this.wins = new WinPresenter(this.runner)
    this.fx = new FxLayer(this.runner)
    this.fx.reducedMotion = this.reduced
    this.world.addChild(this.cabinetLayer, this.reelLayer, this.wins, this.fx)
    app.stage.addChild(this.world)
    app.ticker.add(this.tick)
    this.resizeObserver = new ResizeObserver(() => {
      if (this.destroyed) return
      window.clearTimeout(this.resizeTimer)
      this.resizeTimer = window.setTimeout(() => {
        if (this.destroyed) return
        app.resize()
        this.fit()
      }, 100)
    })
    this.resizeObserver.observe(host)
    document.addEventListener('visibilitychange', this.onVisibility)
  }

  static async create(host: HTMLElement, opts: StageOptions = {}): Promise<SlotStage> {
    const app = new Application()
    const narrow = window.matchMedia('(max-width: 960px)').matches
    const dprCap = narrow ? 1.5 : 2
    await app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: !narrow,
      resolution: Math.min(dprCap, window.devicePixelRatio || 1),
      autoDensity: true,
      powerPreference: 'high-performance',
    })
    host.appendChild(app.canvas)
    return new SlotStage(app, host, opts)
  }

  get isReady(): boolean {
    return this.presentation !== null && !this.destroyed
  }

  setReducedMotion(value: boolean): void {
    this.reduced = value
    this.fx.reducedMotion = value
    for (const r of this.reels) r.motionBlur = !value && !this.turbo
  }

  setTurbo(value: boolean): void {
    this.turbo = value
    for (const r of this.reels) r.motionBlur = !this.reduced && !value
  }

  setCompact(value: boolean): void {
    this.compact = value
    this.applyReelSpeed()
  }

  async setPresentation(p: Presentation, stops: [number, number, number] | null): Promise<void> {
    const hostW = this.host.clientWidth || window.innerWidth
    const layout = computeLayout(p.visibleRows, hostW, { fillWidth: this.compact })
    const stripIds = p.strips.flat()
    const atlas = await SymbolAtlas.build(p.symbols, stripIds, layout.cell * RASTER_SCALE)
    const windows = [0, 1, 2].map((col) => ({
      x: reelX(layout, col),
      y: layout.reelsTop,
      w: layout.cell,
      h: layout.reelsHeight,
    }))
    const [cabinet, shade] = await Promise.all([
      svgTexture(
        cabinetSvg(layout.width, layout.height, windows, this.compact ? 10 : 12, this.compact),
        layout.width * RASTER_SCALE,
        layout.height * RASTER_SCALE,
      ),
      svgTexture(
        reelShadeSvg(layout.cell, layout.reelsHeight),
        layout.cell * RASTER_SCALE,
        layout.reelsHeight * RASTER_SCALE,
      ),
    ])
    if (this.destroyed) {
      atlas.destroy()
      cabinet.destroy(true)
      shade.destroy(true)
      return
    }
    this.teardownScene()
    this.presentation = p
    this.layout = layout
    this.atlas = atlas
    this.ownTextures = [cabinet, shade]

    const cabSprite = new Sprite(cabinet)
    cabSprite.width = layout.width
    cabSprite.height = layout.height
    this.cabinetLayer.addChild(cabSprite)

    this.reels = [0, 1, 2].map((col) => {
      const reel = new ReelView(
        atlas,
        p.strips[col] ?? [],
        layout.rows,
        layout.cell,
        layout.cell,
        this.runner,
      )
      reel.position.set(reelX(layout, col), layout.reelsTop)
      reel.motionBlur = !this.reduced && !this.turbo
      reel.setStop(stops ? stops[col] : 0)
      if (!this.compact) {
        const shadeSprite = new Sprite(shade)
        shadeSprite.width = layout.cell
        shadeSprite.height = layout.reelsHeight
        shadeSprite.position.copyFrom(reel.position)
        this.reelLayer.addChild(reel, shadeSprite)
      } else {
        this.reelLayer.addChild(reel)
      }
      return reel
    })
    this.applyReelSpeed()
    this.wins.configure(layout, this.reels, p.mode)
    this.fx.configure(layout, atlas.coin)
    this.fit()
  }

  showStops(stops: [number, number, number]): void {
    this.reels.forEach((r, i) => {
      r.setStop(stops[i])
    })
  }

  clearWins(): void {
    this.wins.clear()
    this.fx.clear()
  }

  startSpin(): void {
    this.clearWins()
    this.hurried = false
    this.reels.forEach((r, i) => {
      r.startSpin(this.reduced ? 0 : i * 60)
    })
  }

  /** Land on server stops with stagger; slam stop via hurry(). */
  async land(stops: [number, number, number]): Promise<void> {
    const fast = this.turbo || this.compact || this.reduced
    const stagger = fast ? 90 : 140
    const duration = fast ? 320 : 400
    await Promise.all(
      this.reels.map((r, i) =>
        r.stopAt(stops[i], {
          delayMs: i * stagger,
          durationMs: duration,
          hurry: () => this.hurried,
        }),
      ),
    )
  }

  hurry(): void {
    this.hurried = true
  }

  get isHurried(): boolean {
    return this.hurried
  }

  /** Scatter rings + line/way highlights. Cycling continues until the next spin. */
  async presentSpin(spin: SpinData, opts: { cycle: boolean }): Promise<void> {
    const p = this.presentation
    if (!p) return
    const scatters = scatterCells(spin.grid, p.symbols)
    if (
      spin.scatterCount > 0 &&
      (spin.scatterAward > 0 || spin.freeSpinsGrant > 0) &&
      !this.hurried
    ) {
      await this.fx.scatterPulse(scatters, this.turbo ? 700 : 800)
    }
    if (spin.wins.length === 0) return
    const hold = this.hurried ? 250 : this.turbo ? 850 : 950
    await this.wins.show(spin, { holdMs: hold, cycle: opts.cycle, animate: !this.reduced })
  }

  async banner(title: string, subtitle: string, holdMs: number): Promise<void> {
    await this.fx.banner(
      title,
      subtitle,
      this.turbo ? Math.min(holdMs, 1000) : holdMs,
      () => this.hurried,
    )
  }

  async bigWin(amount: number, tier: WinTier): Promise<void> {
    const duration = tier === 'epic' ? 4200 : tier === 'mega' ? 3200 : 2300
    await this.fx.bigWin(
      amount,
      tier,
      this.turbo ? Math.round(duration * 0.65) : duration,
      () => this.hurried,
    )
  }

  setFreeSpins(text: string | null): void {
    this.fx.setFreeSpins(text)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    window.clearTimeout(this.resizeTimer)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.resizeObserver.disconnect()
    this.app.ticker.remove(this.tick)
    this.runner.clear()
    this.teardownScene()
    this.host.style.height = ''
    this.host.style.minHeight = ''
    this.app.destroy({ removeView: true }, { children: true })
  }

  private teardownScene(): void {
    this.wins.clear()
    this.fx.clear()
    this.fx.setFreeSpins(null)
    this.cabinetLayer.removeChildren().forEach((c) => {
      c.destroy()
    })
    this.reelLayer.removeChildren().forEach((c) => {
      c.destroy({ children: true })
    })
    this.reels = []
    this.atlas?.destroy()
    this.atlas = null
    for (const t of this.ownTextures) t.destroy(true)
    this.ownTextures = []
  }

  private fit(): void {
    const layout = this.layout
    if (!layout || this.destroyed) return
    const w = this.host.clientWidth
    if (w <= 0) return

    if (this.compact) {
      // Phone: prefer full width. Desktop/FullHD: also cap height so Spin stays on-screen.
      const maxH = this.compactMaxHeight()
      const scale = Math.min(w / layout.width, maxH / layout.height)
      const neededH = Math.ceil(layout.height * scale)
      if (Math.abs(this.host.clientHeight - neededH) > 1) {
        this.host.style.height = `${neededH}px`
        this.host.style.minHeight = `${neededH}px`
        this.app.resize()
      }
      this.world.scale.set(scale)
      this.world.position.set((w - layout.width * scale) / 2, 0)
      return
    }

    if (this.host.style.height || this.host.style.minHeight) {
      this.host.style.height = ''
      this.host.style.minHeight = ''
      this.app.resize()
    }
    const h = this.host.clientHeight
    if (h <= 0) return
    const scale = Math.min(w / layout.width, h / layout.height)
    this.world.scale.set(scale)
    this.world.position.set((w - layout.width * scale) / 2, (h - layout.height * scale) / 2)
  }

  /** Viewport budget for reels so header + HUD + Spin remain visible. */
  private compactMaxHeight(): number {
    const narrow = window.matchMedia('(max-width: 560px)').matches
    const reserve = narrow ? 300 : 420
    return Math.max(240, window.innerHeight - reserve)
  }

  private applyReelSpeed(): void {
    for (const r of this.reels) {
      r.maxVelocity = 22
      r.acceleration = 90
    }
  }

  private update(dtMs: number): void {
    const dt = Math.min(dtMs, 50)
    this.runner.update(dt)
    for (const r of this.reels) r.update(dt)
    this.fx.update(dt)
  }
}
