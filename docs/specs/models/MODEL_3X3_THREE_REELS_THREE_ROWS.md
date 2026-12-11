---
spec_id: SLOT-LAB-MODEL-3X3
spec_version: 1.0.0
project: SLOT-LAB
language: en
status: implemented
normative: true
geometry:
  reel_count: 3
  visible_rows: 3
  visible_cells: 9
payout_modes: [PAYLINES, ALL_WAYS]
profile_ids:
  paylines: slot-lab-3x3-paylines-9-v1
  all_ways: slot-lab-3x3-all-ways-27-v1
target_rtp: 0.96
currency: VC
real_money_features: false
---

# SLOT LAB — 3×3 Model: Three Reels × Three Rows

## 1. Model identity

**3×3 means three vertical reels/columns and three visible rows.** The field contains nine visible cells.

This specification defines two payout variants over the same geometry and the same immutable reel strips:

| Variant | Profile ID | Payout mode | Paths |
|---|---|---|---:|
| Fixed Lines | `slot-lab-3x3-paylines-9-v1` | `PAYLINES` | 9 |
| All Ways | `slot-lab-3x3-all-ways-27-v1` | `ALL_WAYS` | 27 |

Read `COMMON_MATHEMATICAL_RULES.md` for the shared symbols, reel strips, Wild/Scatter behavior, award tables, Free Spins, and RTP formula. This document contains the geometry-specific values and exact model results.

## 2. Geometry definition

```yaml
geometry_id: 3x3
notation: reel_count_x_visible_rows
reel_count: 3
visible_rows: 3
visible_cells: 9
reel_strip_length: 100
stop_space_size: 1000000
row_index_origin: 0
row_order: top_to_bottom
```

The grid is `grid[reel][row]`. Every reel displays three consecutive circular positions beginning at its selected stop.

## 3. Fixed Paylines variant

```yaml
profile_id: slot-lab-3x3-paylines-9-v1
version: 1
geometry: 3x3
payout_mode: PAYLINES
active_paylines: 9
stake_mode: PER_LINE
bet_per_line_vc: 1
active_line_count: 9
total_paid_stake_vc: 9
target_rtp: 0.96
payout_scale: 3.9125128408149763
```

### 3.1 Canonical 9 paylines

Rows are zero-based. Each three-element tuple selects one row on reel 1, reel 2, and reel 3 respectively. All tuples below are unique and immutable for profile version 1.

```json
[
  [0,0,0], [1,1,1], [2,2,2],
  [0,1,2], [2,1,0],
  [0,1,0], [2,1,2],
  [1,0,1], [1,2,1]
]
```

Each winning line pays independently. If several lines win on one grid, all distinct line awards are added. One line can receive at most one standard award: its highest valid symbol interpretation.

## 4. All Ways variant

```yaml
profile_id: slot-lab-3x3-all-ways-27-v1
version: 1
geometry: 3x3
payout_mode: ALL_WAYS
stake_mode: PER_SPIN
ways_count: 27
total_bet_per_spin_vc: 9
bet_per_way_vc: 0.3333333333333333
target_rtp: 0.96
payout_scale: 3.9125128408149763
```

All Ways enumerates every possible choice of one visible row from each reel:

\[
Ways=3\times3\times3=27
\]

A way is a tuple `[rowOnReel1, rowOnReel2, rowOnReel3]`. The complete set MUST contain every tuple from `[0..2]³` exactly once. Enumeration order MUST be lexicographic for deterministic reports.

Each winning way pays using `betPerWay = totalBetPerSpin / 27`. Different ways pay independently, including ways that share one or more visible cells.

## 5. Shared award tables

The pre-calibration standard award multipliers are:

| Symbol | 3-of-3 multiplier per line/way |
|---|---:|
| CHERRY | 2× |
| LEMON | 2× |
| GRAPE | 3× |
| BELL | 4× |
| CLOVER | 6× |
| SEVEN | 10× |
| WILD | 15× |

Scatter rules:

| Scatter count | Award relative to total stake | Free Spins |
|---:|---:|---:|
| 0–2 | 0× | 0 |
| 3 | 2× | 8 |
| 4 | 8× | 12 |
| 5+ | 30× | 20 |

The Free Spin standard-win multiplier is 2×. Scatter awards are not multiplied during Free Spins. Free Spins cannot retrigger.

## 6. Exact Scatter distribution

The reference distribution is obtained by enumerating all 1,000,000 stop triplets against the exact strips defined in `COMMON_MATHEMATICAL_RULES.md`.

| Scatter symbols visible | Stop triplets | Probability | Percentage |
|---:|---:|---:|---:|
| 0 | 728,910 | 0.728910 | 72.8910% |
| 1 | 218,782 | 0.218782 | 21.8782% |
| 2 | 46,176 | 0.046176 | 4.6176% |
| 3 | 5,680 | 0.005680 | 0.5680% |
| 4 | 434 | 0.000434 | 0.0434% |
| 5 | 18 | 0.000018 | 0.0018% |
| **Total** | **1,000,000** | **1.000000** | **100%** |

Reference bonus metrics:

```yaml
scatter_trigger_threshold: 3
scatter_trigger_probability: 0.006132
scatter_trigger_rate_percent: 0.6132
expected_scatter_award_per_paid_stake_before_scale: 0.015372
expected_free_spins_per_paid_spin: 0.051008
```

The exact distribution has no outcomes above five visible Scatters for the specified reel-strip snapshots. The `5+` award threshold therefore applies to exactly five Scatters in version 1.

## 7. Exact RTP calibration

The expected standard payout for one payline/way, expressed in units of that path's stake and before scaling, is:

\[
Q=0.207992
\]

For this 3×3 geometry:

```yaml
standard_path_expectation_Q: 0.207992
scatter_expectation_S: 0.015372
expected_free_spins_F: 0.051008
free_spin_standard_multiplier_M: 2
raw_theoretical_rtp_before_scale: 0.245366606848
payout_scale: 3.9125128408149763
target_theoretical_rtp: 0.96
calibrated_theoretical_rtp: 0.96
```

Calculation:

\[
R_{raw}=Q+S+F(2Q+S)
\]

\[
R_{raw}=0.207992+0.015372+0.051008(2\times0.207992+0.015372)
=0.245366606848
\]

\[
PayoutScale=0.96/0.245366606848=3.9125128408149763
\]

The same scale applies to both the 9-Paylines and 27-Ways variants because both normalize their path stakes to the same total paid stake. The hit rates differ, but the theoretical RTP is equal.

## 8. Exact base-game hit-rate references

A base-game hit means that at least one standard line/way pays OR the visible Scatter count is at least three. Wins in later Free Spins are excluded from this hit-rate statistic.

| Metric | 9 Paylines | 27 Ways |
|---|---:|---:|
| Standard-symbol hit probability | 0.358770 | 0.599166 |
| Scatter-trigger probability | 0.006132 | 0.006132 |
| Any base-game payout probability | 0.364487 | 0.604064 |
| Any base-game payout percentage | 36.4487% | 60.4064% |

These values are exhaustive probabilities over the 1,000,000 equally likely stop triplets, not Monte Carlo estimates. They are valid only for the exact reel strips, paytable, and canonical payline set in this specification.

## 9. Model acceptance criteria

- [ ] The geometry is exactly 3 reels × 3 visible rows, with 9 cells.
- [ ] All three reel strips have 100 positions and match the reference SHA-256 checksums.
- [ ] Visible symbols are consecutive circular positions from each reel's selected stop.
- [ ] The 9 paylines match the canonical tuples exactly, with no duplicates.
- [ ] The All Ways variant enumerates exactly 27 unique row tuples.
- [ ] Every standard win requires a valid three-reel match.
- [ ] Wild and Scatter follow the shared rules without exceptions.
- [ ] Scatter is counted across all 9 visible cells.
- [ ] The Scatter-count distribution matches Section 6 exactly.
- [ ] The exact `Q`, `S`, `F`, raw RTP, and payout scale match Section 7.
- [ ] Base-game hit-rate references match Section 8 exactly.
- [ ] The theoretical RTP is 96% within an absolute tolerance of `1e-12` after calibration.
- [ ] No rule changes future odds based on player/session history.

## 10. Status

This document defines the mathematical model. **Implementation status:**

- Go authoritative kernel: `backend/internal/mathcore` (play, exact analysis, catalog).
- TypeScript offline mirror: **not** implemented for 3×3 (offline client supports reference 3×5 only; see `../16_FRONTEND_OFFLINE_MATHCORE.md`).

This document does not define application architecture or UI behavior beyond the mathematical fixtures.
