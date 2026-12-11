export class MathcoreError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MathcoreError'
  }
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y !== 0n) {
    const t = x % y
    x = y
    y = t
  }
  return x === 0n ? 1n : x
}

/** Exact rational; mirrors Go mathcore.Rat (no binary float in payout paths). */
export class Rat {
  readonly num: bigint
  readonly den: bigint

  private constructor(num: bigint, den: bigint) {
    if (den === 0n) throw new MathcoreError('mathcore: zero denominator')
    let n = num
    let d = den
    if (d < 0n) {
      n = -n
      d = -d
    }
    const g = gcd(n, d)
    this.num = n / g
    this.den = d / g
  }

  static fromBig(num: bigint, den: bigint): Rat {
    return new Rat(num, den)
  }

  static new(num: number | bigint, den: number | bigint): Rat {
    const n = typeof num === 'bigint' ? num : BigInt(num)
    const d = typeof den === 'bigint' ? den : BigInt(den)
    return new Rat(n, d)
  }

  static must(num: number | bigint, den: number | bigint): Rat {
    return Rat.new(num, den)
  }

  static zero(): Rat {
    return new Rat(0n, 1n)
  }

  static one(): Rat {
    return new Rat(1n, 1n)
  }

  add(b: Rat): Rat {
    return new Rat(this.num * b.den + b.num * this.den, this.den * b.den)
  }

  sub(b: Rat): Rat {
    return new Rat(this.num * b.den - b.num * this.den, this.den * b.den)
  }

  mul(b: Rat): Rat {
    return new Rat(this.num * b.num, this.den * b.den)
  }

  quo(b: Rat): Rat {
    if (b.num === 0n) throw new MathcoreError('mathcore: zero denominator')
    return new Rat(this.num * b.den, this.den * b.num)
  }

  cmp(b: Rat): number {
    const left = this.num * b.den
    const right = b.num * this.den
    if (left < right) return -1
    if (left > right) return 1
    return 0
  }

  sign(): number {
    if (this.num < 0n) return -1
    if (this.num > 0n) return 1
    return 0
  }

  isZero(): boolean {
    return this.num === 0n
  }

  /** Canonical rational string, e.g. "3/2". */
  toString(): string {
    if (this.den === 1n) return this.num.toString()
    return `${this.num.toString()}/${this.den.toString()}`
  }

  /**
   * Decimal presentation matching Go big.Rat FloatString (half-away-from-zero).
   * Used only for UI/API display — not for further math.
   */
  display(prec: number): string {
    const p = prec < 0 ? 0 : prec
    const neg = this.num < 0n
    const num = neg ? -this.num : this.num
    const den = this.den
    const scale = 10n ** BigInt(p)
    const whole = num / den
    const rem = num % den
    // (rem * 10^p) / den with rounding
    const scaled = rem * scale
    let frac = scaled / den
    const rem2 = scaled % den
    if (rem2 * 2n >= den) frac += 1n
    let carry = 0n
    let fracAdj = frac
    if (p > 0) {
      const limit = scale
      if (fracAdj >= limit) {
        carry = fracAdj / limit
        fracAdj = fracAdj % limit
      }
    } else if (rem * 2n >= den) {
      carry = 1n
    }
    const intPart = whole + carry
    if (p === 0) return `${neg ? '-' : ''}${intPart.toString()}`
    const fracStr = fracAdj.toString().padStart(p, '0')
    return `${neg ? '-' : ''}${intPart.toString()}.${fracStr}`
  }

  /** Parse display decimal into number for React state (presentation only). */
  toDisplayNumber(prec = 4): number {
    return Number(this.display(prec))
  }
}
