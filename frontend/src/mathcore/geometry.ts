import { MathcoreError } from './rat'
import type { SymbolId } from './symbol'
import type { ReelStrips } from './strips'

export type Geometry = {
  reelCount: number
  visibleRows: number
}

export function geo3x5(): Geometry {
  return { reelCount: 3, visibleRows: 5 }
}

/** grid[reel][row] — circular window from stop. */
export function buildVisibleGrid(
  strips: ReelStrips,
  stops: readonly [number, number, number],
  geo: Geometry,
): SymbolId[][] {
  if (geo.reelCount !== 3) throw new MathcoreError('mathcore: invalid geometry')
  const grid: SymbolId[][] = []
  for (let r = 0; r < geo.reelCount; r++) {
    const strip = strips[r]
    const n = strip.length
    if (n === 0) throw new MathcoreError('mathcore: invariant violation')
    const stop = stops[r]
    if (stop < 0 || stop >= n) throw new MathcoreError('mathcore: invalid stop index')
    const col: SymbolId[] = []
    for (let y = 0; y < geo.visibleRows; y++) {
      col.push(strip[(stop + y) % n])
    }
    grid.push(col)
  }
  return grid
}
