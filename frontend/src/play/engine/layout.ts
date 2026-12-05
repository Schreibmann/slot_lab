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

export function computeLayout(rows: number): StageLayout {
  const cell = rows >= 5 ? 112 : 150
  const gap = 14
  const padX = 34
  const padTop = 54
  const padBottom = 74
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
