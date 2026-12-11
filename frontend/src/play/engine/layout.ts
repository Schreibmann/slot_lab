export type StageLayout = {
  rows: number
  cell: number
  gap: number
  padX: number
  padTop: number
  padBottom: number
  width: number
  height: number
  reelsTop: number
  reelsHeight: number
}

function cellForViewport(rows: number, viewportWidth: number): number {
  const tall = rows >= 5
  if (viewportWidth <= 400) return tall ? 64 : 84
  if (viewportWidth <= 560) return tall ? 80 : 100
  if (viewportWidth <= 960) return tall ? 96 : 120
  return tall ? 112 : 150
}

export type LayoutOptions = {
  /** Stretch reels to nearly fill the host width (offline / phone). */
  fillWidth?: boolean
}

export function computeLayout(rows: number, viewportWidth = 1200, opts: LayoutOptions = {}): StageLayout {
  if (opts.fillWidth) {
    // Visible gutters inside the single outer gold frame (no per-reel rims).
    const gap = viewportWidth <= 560 ? 10 : 14
    const padX = viewportWidth <= 560 ? 16 : 22
    const padTop = viewportWidth <= 560 ? 16 : 20
    const padBottom = viewportWidth <= 560 ? 16 : 20
    const cell = Math.max(48, Math.floor((Math.max(viewportWidth, 200) - padX * 2 - gap * 2) / 3))
    const reelsHeight = rows * cell
    return {
      rows,
      cell,
      gap,
      padX,
      padTop,
      padBottom,
      width: padX * 2 + cell * 3 + gap * 2,
      height: padTop + reelsHeight + padBottom,
      reelsTop: padTop,
      reelsHeight,
    }
  }
  const cell = cellForViewport(rows, viewportWidth)
  const gap = viewportWidth <= 560 ? 8 : 14
  const padX = viewportWidth <= 560 ? 18 : 34
  const padTop = viewportWidth <= 560 ? 36 : 54
  const padBottom = viewportWidth <= 560 ? 48 : 74
  const reelsHeight = rows * cell
  return {
    rows,
    cell,
    gap,
    padX,
    padTop,
    padBottom,
    width: padX * 2 + cell * 3 + gap * 2,
    height: padTop + reelsHeight + padBottom,
    reelsTop: padTop,
    reelsHeight,
  }
}

export function reelX(layout: StageLayout, col: number): number {
  return layout.padX + col * (layout.cell + layout.gap)
}

export function cellCenter(layout: StageLayout, col: number, row: number): { x: number; y: number } {
  return {
    x: reelX(layout, col) + layout.cell / 2,
    y: layout.reelsTop + row * layout.cell + layout.cell / 2,
  }
}
