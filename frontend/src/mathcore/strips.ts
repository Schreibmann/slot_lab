import { Mulberry32 } from './mulberry32'
import { MathcoreError } from './rat'
import { REFERENCE_WEIGHTS, SYMBOL_APPEND_ORDER, type SymbolId } from './symbol'

export type ReelStrips = [SymbolId[], SymbolId[], SymbolId[]]

export function buildReferenceStrips(): ReelStrips {
  const rng = new Mulberry32(2)
  const out: ReelStrips = [[], [], []]
  for (let reel = 0; reel < 3; reel++) {
    const strip: SymbolId[] = []
    const weights = REFERENCE_WEIGHTS[reel]
    for (let si = 0; si < SYMBOL_APPEND_ORDER.length; si++) {
      const sym = SYMBOL_APPEND_ORDER[si]
      const n = weights[si]
      for (let k = 0; k < n; k++) strip.push(sym)
    }
    if (strip.length !== 100) throw new MathcoreError('mathcore: invariant violation')
    for (let i = 99; i >= 1; i--) {
      const j = rng.nextInt(i + 1)
      const tmp = strip[i]
      strip[i] = strip[j]
      strip[j] = tmp
    }
    out[reel] = strip
  }
  return out
}

export async function stripSHA256(strip: readonly SymbolId[]): Promise<string> {
  const data = new TextEncoder().encode(strip.join(','))
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const REFERENCE_STRIP_CHECKSUMS: readonly [string, string, string] = [
  '4655916426930fb72b536b1fa52b168b59594a0315b6e29e971b4dfa44af03b9',
  '627460acead9473f252ec075063b100993aadb743ed45016a4a8d1b46a4ee55b',
  '58c8580a90f3331ebca1e52ed3da245c7df21631cd9dde7b580995b0e9a8a84f',
]
