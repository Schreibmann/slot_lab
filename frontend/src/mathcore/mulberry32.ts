/** Strip-builder PRNG; matches Go mathcore mulberry32 + COMMON_MATHEMATICAL_RULES. */
export class Mulberry32 {
  private state: number

  constructor(seed: number) {
    this.state = seed >>> 0
  }

  nextUint32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0
    t = (t ^ ((t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0)) >>> 0
    return (t ^ (t >>> 14)) >>> 0
  }

  nextInt(maxExclusive: number): number {
    const v = this.nextUint32()
    return Number((BigInt(v) * BigInt(maxExclusive)) >> 32n)
  }
}
