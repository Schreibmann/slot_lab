import { describe, expect, it } from 'vitest'
import {
  field,
  formatVC,
  landingTarget,
  mod,
  parseCatalog,
  parsePresentation,
  parseRound,
  parseSpin,
  scatterCells,
  winCells,
  windowAt,
  winTier,
} from './presentation'

describe('windowAt', () => {
  const strip = ['A', 'B', 'C', 'D', 'E']

  it('takes rows starting at the stop (stop = top row)', () => {
    expect(windowAt(strip, 1, 3)).toEqual(['B', 'C', 'D'])
  })

  it('wraps around the strip end', () => {
    expect(windowAt(strip, 4, 3)).toEqual(['E', 'A', 'B'])
  })

  it('handles negative and oversized stops', () => {
    expect(windowAt(strip, -1, 2)).toEqual(['E', 'A'])
    expect(windowAt(strip, 12, 2)).toEqual(['C', 'D'])
  })

  it('returns empty for an empty strip', () => {
    expect(windowAt([], 3, 3)).toEqual([])
  })
})

describe('mod', () => {
  it('is always non-negative', () => {
    expect(mod(-1, 5)).toBe(4)
    expect(mod(-10, 5)).toBe(0)
    expect(mod(7, 5)).toBe(2)
  })
})

describe('landingTarget', () => {
  it('is congruent to the stop and at least minTravel below current', () => {
    for (const current of [0, 3.4, 57.9, -12.2]) {
      for (const stop of [0, 7, 99]) {
        const t = landingTarget(current, stop, 100, 6)
        expect(mod(t, 100)).toBe(stop)
        expect(t).toBeLessThanOrEqual(current - 6)
        expect(t).toBeGreaterThan(current - 6 - 100)
      }
    }
  })
})

describe('parsePresentation', () => {
  it('maps API fields and defaults unknown roles', () => {
    const p = parsePresentation({
      session_id: 's1',
      geometry: { reel_count: 3, visible_rows: 5 },
      mode: 'ALL_WAYS',
      lines: [[0, 1, 2], 'bad', [1, 1]],
      strips: [['A', 'B'], ['C'], ['D', 7]],
      symbols: [
        { id: 'A', label: 'Apple', role: 'WILD' },
        { id: 'B', role: 'MYSTERY' },
        { label: 'no id' },
      ],
      stake_per_spin: '25.5',
    })
    expect(p.sessionId).toBe('s1')
    expect(p.visibleRows).toBe(5)
    expect(p.mode).toBe('ALL_WAYS')
    expect(p.lines).toEqual([[0, 1, 2]])
    expect(p.strips).toEqual([['A', 'B'], ['C'], ['D']])
    expect(p.symbols).toEqual([
      { id: 'A', label: 'Apple', role: 'WILD' },
      { id: 'B', label: 'B', role: 'REGULAR' },
    ])
    expect(p.stakePerSpin).toBe(25.5)
  })

  it('falls back to PAYLINES for unknown modes', () => {
    expect(parsePresentation({ mode: 'X' }).mode).toBe('PAYLINES')
  })

  it('rejects non-objects', () => {
    expect(() => parsePresentation(null)).toThrow()
  })
})

describe('parseSpin / parseRound', () => {
  const spinJSON = {
    stops: [3, 4, 5],
    grid: [
      ['A', 'B', 'C'],
      ['A', 'SC', 'C'],
      ['A', 'B', 'SC'],
    ],
    scatter_count: 2,
    standard_win_count: 1,
    spin_payout: '12.5',
    phase: 'BASE',
    free_spins_grant: 0,
    wins: [
      { line_index: 4, rows: [0, 0, 0], symbol: 'A', award: '12.5' },
      { line_index: 1, rows: [0, 1], symbol: 'B', award: '1' },
    ],
    scatter_award: '0',
  }

  it('parses decimal strings and drops malformed wins', () => {
    const s = parseSpin(spinJSON)
    expect(s.stops).toEqual([3, 4, 5])
    expect(s.spinPayout).toBe(12.5)
    expect(s.wins).toEqual([{ lineIndex: 4, rows: [0, 0, 0], symbol: 'A', award: 12.5 }])
  })

  it('tolerates missing wins (omitempty)', () => {
    const s = parseSpin({ stops: [0, 0, 0], grid: [] })
    expect(s.wins).toEqual([])
    expect(s.scatterAward).toBe(0)
  })

  it('parses a round with bonus spins', () => {
    const r = parseRound({
      id: 'r1',
      round_index: 2,
      paid_stake: '25',
      total_payout: '40',
      net_result: '15',
      balance_after: '1015',
      base: spinJSON,
      bonus: [spinJSON, spinJSON],
    })
    expect(r.bonus).toHaveLength(2)
    expect(r.netResult).toBe(15)
    expect(r.base.wins[0].lineIndex).toBe(4)
  })
})

describe('win cell mapping', () => {
  it('dedupes cells shared between wins', () => {
    const cells = winCells([
      { lineIndex: 0, rows: [1, 1, 1], symbol: 'A', award: 1 },
      { lineIndex: 1, rows: [1, 0, 1], symbol: 'A', award: 1 },
    ])
    expect(cells).toEqual([
      { col: 0, row: 1 },
      { col: 1, row: 1 },
      { col: 2, row: 1 },
      { col: 1, row: 0 },
    ])
  })

  it('finds scatter cells by role, with SCATTER id fallback', () => {
    const grid = [
      ['A', 'SC'],
      ['SCATTER', 'B'],
    ]
    expect(scatterCells(grid, [{ id: 'SC', label: 'S', role: 'SCATTER' }])).toEqual([
      { col: 0, row: 1 },
    ])
    expect(scatterCells(grid, [])).toEqual([{ col: 1, row: 0 }])
  })
})

describe('winTier', () => {
  it('uses payout / stake thresholds', () => {
    expect(winTier(0, 10)).toBe('none')
    expect(winTier(50, 10)).toBe('win')
    expect(winTier(100, 10)).toBe('big')
    expect(winTier(250, 10)).toBe('mega')
    expect(winTier(500, 10)).toBe('epic')
    expect(winTier(10, 0)).toBe('none')
  })
})

describe('parseCatalog', () => {
  it('merges published and preview entries', () => {
    const items = parseCatalog(
      {
        items: [
          { version_id: 'v1', label: 'One', mode: 'PAYLINES', geometry: '3x3' },
          { label: 'x' },
        ],
      },
      { items: [{ snapshot_id: 's1', geometry: '3x5' }] },
    )
    expect(items).toEqual([
      { id: 'v1', label: 'One', mode: 'PAYLINES', geometry: '3x3', source: 'published' },
      { id: 's1', label: 's1', mode: '', geometry: '3x5', source: 'preview' },
    ])
  })

  it('tolerates failed requests', () => {
    expect(parseCatalog(null, undefined)).toEqual([])
  })
})

describe('helpers', () => {
  it('formatVC trims whole numbers', () => {
    expect(formatVC(10)).toBe('10')
    expect(formatVC(10.5)).toBe('10.50')
    expect(formatVC(0.004)).toBe('0')
  })

  it('field reads only from objects', () => {
    expect(field({ a: 1 }, 'a')).toBe(1)
    expect(field([1], '0')).toBeUndefined()
    expect(field(null, 'a')).toBeUndefined()
  })
})
