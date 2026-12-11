import { MathcoreError } from './rat'

/** Unbiased integer in [0, n) via CSPRNG rejection sampling (mirrors Go adapt/rng). */
export function drawUniform(n: number): number {
  if (n <= 0) throw new MathcoreError('rng: n must be positive')
  if (n === 1) return 0
  const max = 0x100000000
  const limit = Math.floor(max / n) * n
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    const x = buf[0]
    if (x < limit) return x % n
  }
}

export function drawReelStops(stripLen: number): [number, number, number] {
  return [drawUniform(stripLen), drawUniform(stripLen), drawUniform(stripLen)]
}
