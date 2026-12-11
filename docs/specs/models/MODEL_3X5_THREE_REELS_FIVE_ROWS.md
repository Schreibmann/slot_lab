---
spec_id: SLOT-LAB-MODEL-3X5
spec_version: 1.0.0
project: SLOT-LAB
language: en
status: implemented
normative: true
geometry:
  reel_count: 3
  visible_rows: 5
  visible_cells: 15
payout_modes: [PAYLINES, ALL_WAYS]
profile_ids:
  paylines: slot-lab-3x5-paylines-25-v1
  all_ways: slot-lab-3x5-all-ways-125-v1
target_rtp: 0.96
currency: VC
real_money_features: false
---

# SLOT LAB — 3×5 Model: Three Reels × Five Rows

## 1. Model identity

**3×5 means three vertical reels/columns and five visible rows.** The field contains 15 visible cells.

This specification defines two payout variants over the same geometry and the same immutable reel strips:

| Variant | Profile ID | Payout mode | Paths |
|---|---|---|---:|
| Fixed Lines | `slot-lab-3x5-paylines-25-v1` | `PAYLINES` | 25 |
| All Ways | `slot-lab-3x5-all-ways-125-v1` | `ALL_WAYS` | 125 |

Read `COMMON_MATHEMATICAL_RULES.md` for the shared symbols, reel strips, Wild/Scatter behavior, award tables, Free Spins, and RTP formula. This document contains the geometry-specific values and exact model results.

## 2. Geometry definition

```yaml
geometry_id: 3x5
notation: reel_count_x_visible_rows
reel_count: 3
visible_rows: 5
visible_cells: 15
reel_strip_length: 100
stop_space_size: 1000000
row_index_origin: 0
row_order: top_to_bottom
```

The grid is `grid[reel][row]`. Every reel displays five consecutive circular positions beginning at its selected stop.

## 3. Fixed Paylines variant

```yaml
profile_id: slot-lab-3x5-paylines-25-v1
version: 1
geometry: 3x5
payout_mode: PAYLINES
active_paylines: 25
stake_mode: PER_LINE
bet_per_line_vc: 1
active_line_count: 25
total_paid_stake_vc: 25
target_rtp: 0.96
payout_scale: 2.6706518965135917
```

### 3.1 Canonical 25 paylines

Rows are zero-based. Each three-element tuple selects one row on reel 1, reel 2, and reel 3 respectively. All tuples below are unique and immutable for profile version 1.

```json
[
  [0,0,0], [1,1,1], [2,2,2], [3,3,3], [4,4,4],
  [0,1,2], [2,1,0], [1,2,3], [3,2,1], [2,3,4], [4,3,2],
  [0,0,1], [1,0,0], [1,1,2], [2,1,1], [2,2,3], [3,2,2], [3,3,4], [4,3,3],
  [1,0,1], [3,4,3], [2,1,2], [2,3,2], [0,2,4], [4,2,0]
]
```

Each winning line pays independently. If several lines win on one grid, all distinct line awards are added. One line can receive at most one standard award: its highest valid symbol interpretation.

## 4. All Ways variant

```yaml
profile_id: slot-lab-3x5-all-ways-125-v1
version: 1
geometry: 3x5
payout_mode: ALL_WAYS
stake_mode: PER_SPIN
ways_count: 125
total_bet_per_spin_vc: 25
bet_per_way_vc: 0.2
target_rtp: 0.96
payout_scale: 2.6706518965135917
```

All Ways enumerates every possible choice of one visible row from each reel:

\[
Ways=5\times5\times5=125
\]

A way is a tuple `[rowOnReel1, rowOnReel2, rowOnReel3]`. The complete set MUST contain every tuple from `[0..4]³` exactly once. Enumeration order MUST be lexicographic for deterministic reports.

Each winning way pays using `betPerWay = totalBetPerSpin / 125`. Different ways pay independently, including ways that share one or more visible cells.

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
| 0 | 592,620 | 0.592620 | 59.262% |
| 1 | 289,200 | 0.289200 | 28.920% |
| 2 | 96,500 | 0.096500 | 9.650% |
| 3 | 19,100 | 0.019100 | 1.910% |
| 4 | 2,400 | 0.002400 | 0.240% |
| 5 | 180 | 0.000180 | 0.018% |
| **Total** | **1,000,000** | **1.000000** | **100%** |

Reference bonus metrics:

```yaml
scatter_trigger_threshold: 3
scatter_trigger_probability: 0.02168
scatter_trigger_rate_percent: 2.168
expected_scatter_award_per_paid_stake_before_scale: 0.0628
expected_free_spins_per_paid_spin: 0.1852
```

The exact distribution has no outcomes above five visible Scatters for the specified reel-strip snapshots. The `5+` award threshold therefore applies to exactly five Scatters in version 1.

## 7. Exact RTP calibration

The expected standard payout for one payline/way, expressed in units of that path's stake and before scaling, is:

\[
Q=0.207992
\]

For this 3×5 geometry:

```yaml
standard_path_expectation_Q: 0.207992
scatter_expectation_S: 0.0628
expected_free_spins_F: 0.1852
free_spin_standard_multiplier_M: 2
raw_theoretical_rtp_before_scale: 0.3594627968
payout_scale: 2.6706518965135917
target_theoretical_rtp: 0.96
calibrated_theoretical_rtp: 0.96
```

Calculation:

\[
R_{raw}=Q+S+F(2Q+S)
\]

\[
R_{raw}=0.207992+0.0628+0.1852(2\times0.207992+0.0628)
=0.3594627968
\]

\[
PayoutScale=0.96/0.3594627968=2.6706518965135917
\]

The same scale applies to both the 25-Paylines and 125-Ways variants because both normalize their path stakes to the same total paid stake. The hit rates differ, but the theoretical RTP is equal.

## 8. Exact base-game hit-rate references

A base-game hit means that at least one standard line/way pays OR the visible Scatter count is at least three. Wins in later Free Spins are excluded from this hit-rate statistic.

| Metric | 25 Paylines | 125 Ways |
|---|---:|---:|
| Standard-symbol hit probability | 0.677645 | 0.937760 |
| Scatter-trigger probability | 0.021680 | 0.021680 |
| Any base-game payout probability | 0.689927 | 0.942113 |
| Any base-game payout percentage | 68.9927% | 94.2113% |

These values are exhaustive probabilities over the 1,000,000 equally likely stop triplets, not Monte Carlo estimates. They are valid only for the exact reel strips, paytable, and canonical payline set in this specification.

## 9. Model acceptance criteria

- [ ] The geometry is exactly 3 reels × 5 visible rows, with 15 cells.
- [ ] All three reel strips have 100 positions and match the reference SHA-256 checksums.
- [ ] Visible symbols are consecutive circular positions from each reel's selected stop.
- [ ] The 25 paylines match the canonical tuples exactly, with no duplicates.
- [ ] The All Ways variant enumerates exactly 125 unique row tuples.
- [ ] Every standard win requires a valid three-reel match.
- [ ] Wild and Scatter follow the shared rules without exceptions.
- [ ] Scatter is counted across all 15 visible cells.
- [ ] The Scatter-count distribution matches Section 6 exactly.
- [ ] The exact `Q`, `S`, `F`, raw RTP, and payout scale match Section 7.
- [ ] Base-game hit-rate references match Section 8 exactly.
- [ ] The theoretical RTP is 96% within an absolute tolerance of `1e-12` after calibration.
- [ ] No rule changes future odds based on player/session history.

## 10. Status

This document defines the mathematical model. **Implementation status:**

- Go authoritative kernel: `backend/internal/mathcore` (play, exact analysis, catalog bootstrap).
- TypeScript play-path mirror for offline emulator: `frontend/src/mathcore` (3×5 Paylines + All Ways only; see `../16_FRONTEND_OFFLINE_MATHCORE.md`).

This document does not define application architecture or UI behavior beyond the mathematical fixtures.
