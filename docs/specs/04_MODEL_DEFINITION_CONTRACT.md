---
document_id: SLOT-LAB-MODEL-DEFINITION-CONTRACT
document_version: 1.0.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: declarative-model-definition
---

# Model Definition Contract

## 1. Purpose

This document defines the conceptual and behavioral contract for a saved slot mathematical model. It is the contract shared by Model Builder, validation, analytical calculations, simulation, publication, and the Slot Emulator.

A model definition is declarative data. It describes a probability space and a set of game rules. It is not a script, plugin, uploaded binary, or user-authored executable program.

The definition must be complete enough that two compatible implementations, given the same immutable definition and the same random draws, produce the same mathematical outcome.

## 2. Identity and version separation

The following concepts MUST remain distinct:

- **Math Model:** stable logical identity, name, description, owner and lineage.
- **Model Draft:** mutable authoring workspace with a monotonically increasing revision.
- **Model Definition:** complete declarative mathematical content of one draft revision.
- **Model Snapshot:** immutable canonical copy of one exact definition revision.
- **Model Version:** immutable, validated, releaseable snapshot.
- **Publication:** catalog availability record for an exact Model Version.

A name or description change may be classified as metadata-only, but every published version MUST retain the metadata snapshot needed to identify the version shown to a user. Any change to probability, evaluation, stake, payout, bonus, or outcome-generation semantics MUST create a new mathematical version.

## 3. Definition completeness

A complete definition MUST specify, directly or through explicit versioned references:

1. schema version and required engine capabilities;
2. geometry and grid indexing convention;
3. symbol identifiers and symbol roles;
4. probability source and reel/stop definitions;
5. stop-selection distribution;
6. visible-window construction rules;
7. win-evaluation mode and exact evaluation rules;
8. payline definitions when `PAYLINES` is selected;
9. paytable and match-length semantics;
10. stake policy and total-stake calculation;
11. Scatter behavior and award thresholds;
12. bonus-feature state transitions and their limits;
13. multipliers and their application order;
14. payout scaling/calibration parameters;
15. payout precision and settlement rules;
16. model-level target metrics, clearly marked as targets rather than achieved facts.

A definition that omits a probability-affecting field MUST be rejected unless the schema explicitly supplies a versioned default. Silent defaults are prohibited for published models.

## 4. Geometry contract

The canonical notation is `reel_count × visible_row_count`.

- `3×5` means three reels and five visible rows.
- `3×3` means three reels and three visible rows.
- The first index is the reel/column, increasing left to right.
- The second index is the visible row, increasing top to bottom.
- The canonical grid representation is `grid[reel][row]`.

The initial product scope explicitly includes `3×5` and `3×3`. A previous `5×3` prototype is a different geometry and MUST NOT be inferred from, or silently converted into, either supported geometry.

A geometry definition MUST include reel count, visible row count, row order, window direction, and any supported indexing rules. The number of visible cells is derived as `reel_count × visible_row_count` and MUST NOT be independently editable.

## 5. Probability source contract

### 5.1 Initial supported source: circular reel strips

The initial model family uses immutable circular reel strips. Each reel definition contains an ordered symbol sequence. A runtime stop selects one index on each reel according to the declared stop distribution. The visible window is constructed from consecutive positions on that circular strip according to the declared window direction.

For the current reference models:

- there are exactly three reels;
- each reel has a strip of 100 positions;
- stop indices are selected independently and uniformly from `[0, 99]`;
- visible positions on the same reel are adjacent strip positions and are therefore dependent;
- separate reels are independent unless a future version explicitly defines otherwise.

The exact strip order is probability-affecting data. Matching symbol counts are not sufficient to establish equivalence between two strips because order affects the visible-window distribution.

### 5.2 Future probability sources

Weighted stop tables, symbol-weighted direct cell generation, externally supplied probability tables, or correlated reel stops MAY be considered later. Each probability-source type requires its own formal semantics, validator, RNG-draw contract, and analytical support declaration.

A model MUST NOT use an unsupported probability source merely because it can be represented as JSON.

### 5.3 Uniform integer selection

If a source requires a uniform integer in `[0, n)`, the RNG adapter MUST provide an unbiased result. Modulo reduction of a random integer MUST NOT be used unless the source range is an exact divisor of the random domain. Rejection sampling or an equivalent unbiased technique is required.

## 6. Symbol contract

Every symbol has a stable identifier and an explicit role. The initial reference models define:

- regular paying symbols;
- `WILD` substitution symbol;
- `SCATTER` trigger/payout symbol.

The definition MUST explicitly state whether a symbol can pay, substitute, trigger a feature, or participate in a particular evaluator. The engine MUST NOT infer semantics from display names, icons, ordering, or UI labels.

### 6.1 WILD

A Wild rule MUST specify:

- which regular symbols it can substitute for;
- which symbols it cannot substitute for;
- whether Wild can form its own award;
- whether more than one interpretation is possible;
- the selection rule when multiple interpretations are payable.

For the current reference models, Wild substitutes for regular paying symbols, not Scatter. A line/way receives at most one standard award: the highest valid award under the model's declared comparison rule.

### 6.2 SCATTER

A Scatter rule MUST specify the counting domain (normally all visible cells), thresholds, awards, feature triggers, and whether it is active during bonus spins. Scatter is not implicitly a payline or All Ways symbol.

## 7. Evaluation modes

The initial contract supports the following evaluation modes.

### 7.1 `PAYLINES`

A payline is an ordered row index for every reel. For `R` reels, a line contains exactly `R` row indices. Each row index MUST be within the geometry's visible-row range.

A model must provide an explicit set of unique paylines. Their order is stable for reporting, but order MUST NOT affect aggregate payout. Each line is evaluated independently. A line may award at most one standard-symbol payout unless a future evaluation version explicitly defines otherwise.

### 7.2 `ALL_WAYS`

All Ways selects one visible row from each reel. The maximum number of ways is:

\[
Ways = visible\_row\_count^{reel\_count}
\]

Therefore:

- `3×5` has `5^3 = 125` possible ways;
- `3×3` has `3^3 = 27` possible ways.

The evaluator MUST implement the All Ways semantics directly. It MUST NOT require generating synthetic paylines as the internal representation.

The model must define match direction, minimum match length, symbol substitution, extension behavior, and payout multipliers. The initial three-reel reference models require a valid three-reel left-to-right match.

### 7.3 Future modes

`CLUSTER_PAYS`, `CASCADING`, `MEGAWAYS`, and other evaluation families are not implicitly supported by this contract. Each requires a separate versioned evaluator specification and validation capability before a model may select it.

## 8. Paytable contract

A paytable entry MUST identify:

- paying symbol or symbol class;
- required match length;
- multiplier or fixed award;
- multiplier basis (line stake, way stake, total paid-round stake, or another explicitly named basis);
- applicable game phase (base spin, free spin, bonus state);
- precedence when multiple award interpretations are possible.

Missing entries MUST have a declared meaning. For the reference models, a missing match-length entry means zero award. It MUST NOT be treated as an implicit interpolated value.

All multipliers used in payout calculations MUST be represented exactly (for example as rational values), not as binary floating-point constants.

## 9. Stake policy contract

The model MUST define how a user-selected stake becomes a total paid stake.

Supported initial policies:

- `PER_LINE`: total paid stake equals stake per active line multiplied by the number of active lines;
- `PER_SPIN`: one total stake is allocated across all ways according to the declared ways count.

For All Ways, the per-way stake may be fractional. It MUST remain exact through the full payout calculation. Individual ways MUST NOT be rounded before aggregate payout is calculated.

The model must define minimum and maximum permitted stakes, stake increment, and any exact-representation constraints. Invalid stakes MUST be rejected before RNG is consumed.

## 10. Bonus-feature contract

Every feature is an explicit state machine or bounded rule set. It MUST define:

- trigger conditions;
- entry state;
- allowed transitions;
- number of additional spins or actions;
- applicable stake basis;
- payout multiplier scope;
- retrigger behavior;
- termination condition;
- maximum execution bound;
- effects on the paid-round aggregate.

The current reference models use Scatter-triggered Free Spins. Free Spins do not require extra stake, do not retrigger, and remain part of the originating paid round. Scatter awards during Free Spins may be paid but do not grant more Free Spins. Regular-symbol Free Spin awards use the defined Free Spin multiplier; Scatter awards do not receive that multiplier.

A model definition MUST NOT contain an unbounded bonus loop.

## 11. Payout scale and calibration

A payout scale is a fixed, versioned parameter applied according to an explicitly declared scope. It MUST NOT be adapted during gameplay.

A target RTP is an input constraint, not an outcome assertion. When calibration is supported, the calibrator MUST:

1. compute the unscaled expected return using a declared exact or approximate method;
2. verify that the payout scale affects all included awards linearly, if a single scale factor is to be used;
3. solve for the scale using the declared target;
4. recompute the calibrated metric independently;
5. report precision, method, unsupported components, and any assumptions;
6. preserve the calibrated value in the immutable model snapshot.

If the model's payouts are not linear in the proposed scale, a single-factor calibration MUST be rejected rather than approximated silently.

## 12. Canonical serialization and hashing

A snapshot MUST be canonicalized before hashing. Canonicalization rules MUST specify:

- stable object-key ordering;
- stable array ordering where order is semantically meaningful;
- normalized exact-number representation;
- explicit schema version;
- omission/null/default semantics;
- Unicode normalization policy for identifiers and metadata included in the hash.

The content hash MUST cover all probability-affecting and payout-affecting fields, all feature rules, all engine capability requirements, and the exact immutable reel-strip data or its content-addressed reference.

A display-only metadata change MAY use a separate metadata hash, but must not alter the mathematical-definition hash.

## 13. Validation requirements

A definition must pass schema, structural, semantic, probability, evaluator, payout, feature-bound, precision, and engine-compatibility validation before publication.

Validation MUST reject:

- duplicate symbol IDs or invalid symbol roles;
- reel strips with invalid lengths or unknown symbols;
- invalid or biased stop distributions;
- paylines with invalid row indices or duplicate definitions;
- paytables referring to unknown symbols or impossible match lengths;
- undefined stake bases;
- negative weights or awards where prohibited;
- unbounded bonus transitions;
- unsupported evaluator or probability-source types;
- precision overflow beyond configured bounds;
- any model that requires executable user code.

## 14. Acceptance criteria

- [ ] A definition is complete and declarative.
- [ ] Geometry is unambiguous and uses `reel_count × visible_row_count`.
- [ ] Every probability-affecting value is explicit or supplied by a versioned schema default.
- [ ] Probability-source semantics are versioned and testable.
- [ ] Every evaluation mode has formal deterministic rules.
- [ ] Exact amounts and multipliers are preserved through evaluation.
- [ ] Bonus execution is bounded and deterministic given its RNG stream.
- [ ] Canonical snapshots are immutable and content-addressable.
- [ ] Unsupported capabilities prevent publication.
- [ ] The same definition snapshot is consumed by validation, analytics, simulation, and emulator execution.
