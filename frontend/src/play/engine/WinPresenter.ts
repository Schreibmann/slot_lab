import { Container, Graphics, Text } from 'pixi.js'
import { formatVC, winCells, type SpinData, type WinInfo } from '../presentation'
import { cellCenter, reelX, type StageLayout } from './layout'
import type { ReelView } from './ReelView'
import { ease, type TweenRunner } from './tween'

const LINE_COLORS = [
  0xffd23a, 0x3d9cf0, 0x3ecf8e, 0xff6b6b, 0xff9f43, 0x5fd7ff, 0xf368e0, 0xa3e635, 0xfacc15, 0x60a5fa,
  0xf87171, 0x34d399, 0xfbbf24, 0x22d3ee, 0xe879f9, 0x4ade80, 0xfb923c, 0x93c5fd, 0xfca5a5, 0x86efac,
]

const MAX_DRAWN = 25
const MAX_CYCLED = 15

/** Draws paylines / ways, frames winning cells and pulses their symbols. */
export class WinPresenter extends Container {
  private readonly lines = new Graphics()
  private readonly frames = new Graphics()
  private readonly caption: Text
  private generation = 0
  private layout: StageLayout | null = null
  private reels: ReelView[] = []
  private mode: 'PAYLINES' | 'ALL_WAYS' = 'PAYLINES'
  private readonly runner: TweenRunner

  constructor(runner: TweenRunner) {
    super()
    this.runner = runner
    this.caption = new Text({
      text: '',
      style: {
        fontFamily: 'Segoe UI, Arial, sans-serif',
        fontSize: 26,
        fontWeight: '700',
        fill: 0xffffff,
        stroke: { color: 0x05070b, width: 5 },
      },
    })
    this.caption.anchor.set(0.5)
    this.addChild(this.lines, this.frames, this.caption)
  }

  configure(layout: StageLayout, reels: ReelView[], mode: 'PAYLINES' | 'ALL_WAYS'): void {
    this.layout = layout
    this.reels = reels
    this.mode = mode
    this.caption.position.set(layout.width / 2, layout.reelsTop + layout.reelsHeight + 22)
    this.clear()
  }

  clear(): void {
    this.generation++
    this.lines.clear()
    this.frames.clear()
    this.caption.text = ''
    for (const reel of this.reels) reel.setDimmed(null)
  }

  /** Show all wins together, then (optionally) keep cycling single wins until clear(). */
  async show(spin: SpinData, opts: { holdMs: number; cycle: boolean; animate: boolean }): Promise<void> {
    this.clear()
    if (!this.layout || spin.wins.length === 0) return
    const gen = this.generation
    this.drawWins(spin.wins.slice(0, MAX_DRAWN))
    this.dimExcept(spin.wins)
    const total = spin.wins.reduce((a, w) => a + w.award, 0)
    this.caption.text = spin.wins.length === 1 ? `Выигрыш ${formatVC(total)}` : `${spin.wins.length} выигрыша · ${formatVC(total)}`
    if (opts.animate) await this.pulse(spin.wins, opts.holdMs)
    else await this.runner.delay(opts.holdMs)
    if (gen !== this.generation || !opts.cycle || spin.wins.length < 2) return
    void this.cycle(spin.wins.slice(0, MAX_CYCLED), gen, opts.animate)
  }

  private async cycle(wins: WinInfo[], gen: number, animate: boolean): Promise<void> {
    let i = 0
    while (gen === this.generation) {
      const win = wins[i % wins.length]
      this.lines.clear()
      this.frames.clear()
      this.drawWins([win])
      this.dimExcept([win])
      const prefix = this.mode === 'PAYLINES' ? `Линия ${win.lineIndex + 1}` : `Путь ${win.lineIndex + 1}`
      this.caption.text = `${prefix}: ${formatVC(win.award)}`
      if (animate) await this.pulse([win], 900)
      else await this.runner.delay(900)
      i++
    }
  }

  private drawWins(wins: WinInfo[]): void {
    const layout = this.layout
    if (!layout) return
    for (const win of wins) {
      const color = LINE_COLORS[win.lineIndex % LINE_COLORS.length]
      const pts = [0, 1, 2].map((c) => cellCenter(layout, c, win.rows[c]))
      const startX = reelX(layout, 0) - layout.gap
      const endX = reelX(layout, 2) + layout.cell + layout.gap
      const path = (g: Graphics) => {
        g.moveTo(startX, pts[0].y)
        for (const p of pts) g.lineTo(p.x, p.y)
        g.lineTo(endX, pts[2].y)
      }
      path(this.lines)
      this.lines.stroke({ width: 16, color, alpha: 0.22, cap: 'round', join: 'round' })
      path(this.lines)
      this.lines.stroke({ width: 5, color, alpha: 0.95, cap: 'round', join: 'round' })
      if (this.mode === 'PAYLINES') {
        this.lines.circle(startX, pts[0].y, 11).fill({ color }).stroke({ width: 2, color: 0x05070b })
      }
    }
    for (const cell of winCells(wins)) {
      const x = reelX(layout, cell.col)
      const y = layout.reelsTop + cell.row * layout.cell
      this.frames
        .roundRect(x + 4, y + 4, layout.cell - 8, layout.cell - 8, 14)
        .stroke({ width: 4, color: 0xffd23a, alpha: 0.95 })
    }
  }

  private dimExcept(wins: WinInfo[]): void {
    const keep = new Map<number, Set<number>>()
    for (const cell of winCells(wins)) {
      const set = keep.get(cell.col) ?? new Set<number>()
      set.add(cell.row)
      keep.set(cell.col, set)
    }
    this.reels.forEach((reel, col) => reel.setDimmed(keep.get(col) ?? new Set<number>()))
  }

  private async pulse(wins: WinInfo[], durationMs: number): Promise<void> {
    const sprites = winCells(wins)
      .map((c) => this.reels[c.col]?.spriteAt(c.row))
      .filter((s) => s !== undefined)
    const base = sprites.map((s) => ({ s, x: s.scale.x, y: s.scale.y }))
    const gen = this.generation
    const handle = this.runner.tween(
      Math.max(1, durationMs),
      (k) => {
        if (gen !== this.generation) {
          handle.cancel()
          return
        }
        const bump = 1 + 0.14 * Math.abs(Math.sin(k * Math.PI * 2))
        for (const b of base) b.s.scale.set(b.x * bump, b.y * bump)
      },
      ease.linear,
    )
    await handle.done
    for (const b of base) b.s.scale.set(b.x, b.y)
  }
}
