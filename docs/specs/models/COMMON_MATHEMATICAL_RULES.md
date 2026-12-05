---
spec_id: SLOT-LAB-THREE-REEL-COMMON-MATH
spec_version: 1.0.0
project: SLOT-LAB
language: en
status: specified-not-implemented
normative: true
currency: VC
real_money_features: false
applies_to:
  - slot-lab-3x5-paylines-25-v1
  - slot-lab-3x5-all-ways-125-v1
  - slot-lab-3x3-paylines-9-v1
  - slot-lab-3x3-all-ways-27-v1
---

# SLOT LAB — Common Mathematical Rules for Three-Reel Models

## 1. Purpose and scope

This document defines the shared mathematical rules for two three-reel geometries:

- **3×5:** 3 reels (columns) × 5 visible rows.
- **3×3:** 3 reels (columns) × 3 visible rows.

The notation is normative: **the first number is the reel/column count; the second number is the visible row count**. Therefore, 3×5 is not a five-reel, three-row machine.

This is a mathematical model specification only. It does not prescribe application architecture, UI implementation, persistence, APIs, frameworks, or deployment.

The keywords **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, and **MAY** are normative.

## 2. Product boundaries

- All balances, stakes, and awards are denominated in virtual credits (`VC`).
- VC is not purchasable, transferable, redeemable, or withdrawable.
- The models MUST NOT include deposits, payments, cash-out, real-money wagering, or casino integrations.
- Every probability and award rule MUST remain fixed for the lifetime of a model version.
- A previous win, loss, balance, session duration, or player action MUST NOT change future probabilities or awards.
- The models are educational/statistical simulations, not a way to predict or influence outcomes in external gambling products.

## 3. Reel geometry and stop selection

### 3.1 Geometry convention

The mathematical grid is indexed as `grid[reel][row]`:

- `reel` is `0..2` from left to right.
- `row` is `0..rows-1` from top to bottom.
- 3×5 contains 15 visible cells.
- 3×3 contains 9 visible cells.

### 3.2 Circular reel strips

Each model uses exactly three immutable circular reel strips, each containing 100 symbol positions.

For each reel `r`, select one stop position independently and uniformly:

\[
S_r \sim Uniform\{0,1,\ldots,99\}
\]

The visible grid is:

\[
G_{r,y}=Strip_r[(S_r+y)\bmod 100]
\]

The same stop selects the entire visible window on one reel. Visible cells on one reel are adjacent strip positions and MUST NOT be modelled as independent symbol draws. Stops on different reels are independent.

The base stop space contains exactly:

\[
100^3=1,000,000
\]

equally likely stop triplets. Exact model statistics in the geometry documents are obtained by exhaustive enumeration of this space.

### 3.3 Gameplay RNG and analysis RNG

- A gameplay stop selector MUST produce unbiased independent integers in `[0, 100)`.
- A cryptographically secure source with rejection sampling SHOULD be used for runtime randomness, even though this prototype uses no real money.
- Reproducible simulations MAY use a seeded deterministic PRNG. The seed MUST be recorded in each simulation report.
- The design-time reel-strip builder seed defined below is separate from the runtime stop RNG.

## 4. Canonical symbols and reel weights

The symbol identifiers and ordering are fixed:

```yaml
symbols:
  - CHERRY
  - LEMON
  - GRAPE
  - BELL
  - CLOVER
  - SEVEN
  - WILD
  - SCATTER
regular_symbols: [CHERRY, LEMON, GRAPE, BELL, CLOVER, SEVEN]
wild_symbol: WILD
scatter_symbol: SCATTER
```

Each weight vector sums to exactly 100 positions:

| Symbol | Reel 1 | Reel 2 | Reel 3 |
|---|---:|---:|---:|
| CHERRY | 24 | 20 | 18 |
| LEMON | 19 | 18 | 18 |
| GRAPE | 15 | 16 | 15 |
| BELL | 13 | 14 | 15 |
| CLOVER | 11 | 12 | 12 |
| SEVEN | 9 | 10 | 11 |
| WILD | 6 | 6 | 7 |
| SCATTER | 3 | 4 | 4 |
| **Total** | **100** | **100** | **100** |

### 4.1 Deterministic reel-strip definition

The exact reel strips used for the reference statistics MUST be generated as follows:

```yaml
symbol_append_order: [CHERRY, LEMON, GRAPE, BELL, CLOVER, SEVEN, WILD, SCATTER]
strip_builder_algorithm: MULBERRY32
strip_builder_seed: 2
shuffle: FISHER_YATES_DESCENDING
rng_instance: shared_across_reel_1_to_reel_3
strip_length: 100
```

Normative generation procedure:

1. Start one Mulberry32 PRNG instance with unsigned 32-bit state `2`.
2. For each reel in order 1, 2, 3, append each symbol in `symbol_append_order` the number of times specified by that reel's weights.
3. Shuffle each 100-element array using descending Fisher–Yates: for `i = 99` down to `1`, choose `j = floor(nextUint32 / 2^32 × (i + 1))` and swap elements `i` and `j`.
4. Continue using the same PRNG state for the next reel; do not reseed between reels.
5. Store the resulting strips as immutable model data. Do not reshuffle during gameplay.

Mulberry32 unsigned 32-bit operations are defined by:

```text
state = (state + 0x6D2B79F5) mod 2^32
t = state
t = imul(t XOR (t >>> 15), t OR 1)
t = t XOR (t + imul(t XOR (t >>> 7), t OR 61))
nextUint32 = (t XOR (t >>> 14)) >>> 0
```

`imul` means signed 32-bit multiplication with the low 32 bits retained. All XOR, OR, and shift operations use 32-bit integer semantics. `nextInt(maxExclusive)` is `floor(nextUint32 / 2^32 × maxExclusive)`.

The following checksums validate the exact strips. The digest is SHA-256 over the UTF-8 bytes of the comma-separated symbol IDs (`strip.join(",")`):

| Reel | SHA-256 |
|---|---|
| Reel 1 | `4655916426930fb72b536b1fa52b168b59594a0315b6e29e971b4dfa44af03b9` |
| Reel 2 | `627460acead9473f252ec075063b100993aadb743ed45016a4a8d1b46a4ee55b` |
| Reel 3 | `58c8580a90f3331ebca1e52ed3da245c7df21631cd9dde7b580995b0e9a8a84f` |

If a generated strip does not match its checksum, the implementation MUST NOT use the reference RTP constants or reference statistics in the geometry-specific documents.

## 5. Symbol and match rules

### 5.1 WILD

- `WILD` substitutes for any one regular symbol (`CHERRY` through `SEVEN`) when evaluating a payline or way.
- `WILD` MUST NOT substitute for `SCATTER`.
- Three WILD symbols form a WILD combination and use the WILD award.
- If a line/way can be interpreted as more than one payable regular symbol, award only the single highest valid multiplier for that line/way.
- A line/way MUST NOT receive multiple standard-symbol awards for the same three cells.

### 5.2 SCATTER

- `SCATTER` does not participate in payline or All Ways combinations.
- Scatter count is the total number of visible Scatter cells across all reels and all visible rows.
- Scatter awards are independent of payline/way awards and can be added to them.
- Scatter awards use the total stake of the paid round, not the stake of an individual line or way.

### 5.3 Standard match length

These are three-reel models. A standard combination MUST match all three reels, left to right. Two-of-three matches do not pay.

## 6. Standard paytable before calibration

All standard awards are multipliers of the stake allocated to one payline or one way, before applying the profile's fixed `payout_scale`:

| Symbol | Three matching reels |
|---|---:|
| CHERRY | 2× |
| LEMON | 2× |
| GRAPE | 3× |
| BELL | 4× |
| CLOVER | 6× |
| SEVEN | 10× |
| WILD | 15× |

No two-of-three, four-of-three, or five-of-three award exists in these geometries.

## 7. Scatter and Free Spins rules

The common award tables are:

| Visible Scatter count | Scatter award | Free Spins awarded |
|---:|---:|---:|
| 0–2 | 0× total stake | 0 |
| 3 | 2× total stake | 8 |
| 4 | 8× total stake | 12 |
| 5 or more | 30× total stake | 20 |

Rules:

1. The greatest threshold less than or equal to the observed Scatter count is used.
2. Scatter awards are paid on both paid spins and Free Spins.
3. Free Spins are awarded only by the paid base spin.
4. Scatter during a Free Spin may pay, but MUST NOT award additional Free Spins.
5. Free Spins do not require additional stake.
6. Standard line/way awards during Free Spins receive a `2×` Free Spin multiplier.
7. Scatter awards during Free Spins do not receive the `2×` multiplier.
8. The Free Spin sequence uses the same immutable strips, paytable, Scatter table, and payout scale as its originating paid round.
9. The original paid round's total stake is the reference stake for all Free Spin Scatter awards.

## 8. Stake accounting

The two payout modes use different stake presentation, but the same total-stake basis for RTP:

### 8.1 PAYLINES

```text
totalStake = betPerLine × activePaylineCount
lineAward = paytableMultiplier × betPerLine × payoutScale
scatterAward = scatterMultiplier × totalStake × payoutScale
```

### 8.2 ALL_WAYS

```text
waysCount = rows ^ 3
betPerWay = totalBetPerSpin / waysCount
wayAward = paytableMultiplier × betPerWay × payoutScale
scatterAward = scatterMultiplier × totalBetPerSpin × payoutScale
```

All ways are evaluated independently and each distinct winning way pays. A Wild cell may therefore participate in multiple different winning ways. This is intentional and is part of the All Ways definition.

Fractional VC values MUST retain full precision during the mathematical calculation. Rounding is presentation-only and MUST NOT occur per way before summing awards.

### 8.3 RTP denominator

RTP is total awards divided by paid stake. Free Spins contribute awards but add no paid stake to the denominator.

## 9. Shared exact RTP derivation

Let:

- `Q` be the exact expected standard award for one payline/way, in units of that path's stake, before payout scaling;
- `S_g` be the expected Scatter award in units of one total paid stake for geometry `g`, before payout scaling;
- `F_g` be the expected number of Free Spins awarded per paid base spin for geometry `g`;
- `M = 2` be the standard-award Free Spin multiplier.

For the specified strips and standard paytable:

\[
Q=0.207992
\]

For either payout mode, the expected standard return per unit of total stake is `Q`:

- PAYLINES: `N` paths each receive one line stake, and total stake is `N × betPerLine`.
- ALL_WAYS: `W` paths each receive `totalStake / W`.

The geometry-specific Scatter expectation and Free Spin expectation are supplied in the geometry documents. Since Free Spins do not retrigger and use the same outcome distribution:

\[
R_{raw,g}=Q+S_g+F_g\times(MQ+S_g)
\]

The fixed design-time payout scale for a 96% target is:

\[
PayoutScale_g=0.96/R_{raw,g}
\]

The scale MUST be fixed for the complete model version. It MUST NOT be recalculated from recent session outcomes, player balance, or Monte Carlo results.

The PAYLINES and ALL_WAYS variants of the same geometry therefore use the same theoretical RTP scale under this normalized stake definition. Their hit rates and the distribution of individual awards are different.

## 10. Exact-analysis requirements

For each geometry, the exact reference analysis MUST enumerate all 1,000,000 combinations of the three reel stops. Each stop triplet has probability exactly `1 / 1,000,000`.

The analysis MUST use the actual circular strips and visible windows. It MUST NOT approximate the Scatter count by treating visible cells on the same reel as independent.

The exact analysis MUST reproduce:

- the full Scatter-count distribution;
- Scatter trigger probability (`Scatter count >= 3`);
- expected Scatter award `S_g`;
- expected Free Spins `F_g`;
- standard one-path expectation `Q`;
- calibrated theoretical RTP;
- base-game hit rates for each payout mode.

A base-game hit means that the paid base grid produces at least one standard payline/way award OR a Scatter award. It does not include awards earned in the later Free Spin sequence. Bonus trigger rate is reported separately.

Reference hit rates are exact finite-space probabilities for the strip snapshots and payout rules in this specification; they are not Monte Carlo estimates.

## 11. Model invariants

- The three reel strips are immutable within a model version.
- The runtime stop choices are independent and uniform.
- The grid is generated from one stop per reel and consecutive circular strip positions.
- The order of visible rows is top-to-bottom.
- Standard matches require all three reels.
- Wild substitutes only for regular symbols.
- Scatter is counted across the complete visible grid.
- Scatter awards may stack with standard wins.
- Free Spins do not retrigger.
- No probability or award is adjusted using player/session history.
- Any change to weights, strip builder, strip seed, strip order, paytable, paylines, Scatter table, Free Spin rules, stake accounting, or payout scale creates a new immutable model version and invalidates the affected reference statistics.

## 12. Explicit non-goals

These model specifications do not include Cluster Pays, Cascading/Tumbling Reels, Megaways, Hold-and-Win, progressive jackpots, bonus-buy mechanics, adaptive odds, player profiling, real-money wagering, payments, deposits, withdrawals, or external casino services.
