---
document_id: SLOT-LAB-MATHEMATICAL-CORE-CONTRACT
document_version: 1.1.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: deterministic-mathematical-kernel
---

# Mathematical Core Contract

## 1. Purpose

The Mathematical Core is the authoritative domain kernel for interpreting a Model Definition and producing mathematically correct game outcomes and analytical values.

**Implementation note (v1):** the authoritative kernel lives in Go at `backend/internal/mathcore`. A TypeScript play-path mirror exists at `frontend/src/mathcore` solely for offline emulator spins when the API is unreachable (see `16_FRONTEND_OFFLINE_MATHCORE.md` and ADR-024). That mirror is not a second analytical authority: exact analysis, calibration, Monte Carlo, validation, and online sessions MUST continue to use the Go core.

It is shared by:

- interactive game execution;
- validation and model preview;
- exact probability analysis;
- payout calibration;
- Monte Carlo simulation;
- replay and regression tests.

Online/server consumers MUST NOT maintain independent implementations of reel-window construction, Wild substitution, Scatter evaluation, payout calculation, stake accounting, or feature transitions. The offline TypeScript mirror is an explicitly allowed exception limited to the play-path operations listed in `16_FRONTEND_OFFLINE_MATHCORE.md`, and it MUST stay parity-tested against the Go reference behavior for the supported 3×5 profiles.

## 2. Core responsibilities

The core is responsible for:

1. interpreting a validated immutable Model Definition;
2. constructing visible grids from reel stops;
3. evaluating the configured win mode;
4. evaluating Scatter and feature triggers;
5. advancing bounded bonus states;
6. calculating exact awards;
7. aggregating the complete paid-round result;
8. exposing mathematical primitives required by analytical evaluation.

It is not responsible for HTTP, persistence, transactions, user identity, browser animation, job scheduling, logging infrastructure, or UI presentation.

## 3. Functional purity boundary

Core mathematical operations SHOULD be deterministic functions of:

- an immutable Model Snapshot;
- an explicit game or analytical input;
- explicit random values or a supplied RNG interface;
- an explicit engine-rules version.

The core MUST NOT access global random state, system time, network, database, environment variables, or mutable process-wide configuration.

The core MUST NOT read player balance, previous outcomes, session duration, or interaction timing to alter probability or payout behavior.

A model's RNG dependency is explicit. The mathematical rules define what to do with random draws; the RNG implementation supplies the draws.

## 4. Conceptual operation contracts

The following operations define behavior, not a required Go package or exact function signature.

| Operation | Input | Output |
|---|---|---|
| `ValidateDefinition` | Definition, schema version, engine capabilities | Structured validation result |
| `CompileModel` | Immutable snapshot, engine build/capabilities | immutable `ModelExecutionPlan` or explicit compilation failure |
| `BuildVisibleGrid` | Model snapshot, one stop per reel | Immutable visible grid and stop evidence |
| `EvaluateStandardWins` | Snapshot, grid, stake context, game phase | Ordered standard-win awards |
| `EvaluateScatter` | Snapshot, grid, originating paid stake, phase | Scatter count, award, feature trigger |
| `AdvanceFeatureState` | Snapshot, current feature state, spin evaluation | Next feature state or completion |
| `CalculateSpinPayout` | Evaluated wins, multipliers, exact stake values | Exact spin payout breakdown |
| `AggregatePaidRound` | Paid base-spin outcome and bonus outcomes | Complete paid-round result |
| `CalculateExactMetrics` | Snapshot, supported analysis request | Exact metrics or explicit unsupported result |
| `CalibratePayouts` | Snapshot, target constraints, analysis result | Candidate calibrated definition and report |

Every operation MUST return explicit errors for invalid inputs or unsupported behavior. It MUST NOT silently substitute a default rule.

## 5. Outcome-generation contract

For the circular reel-strip source:

1. receive exactly one valid stop index for every reel;
2. validate each index against the corresponding strip length;
3. construct visible rows according to the geometry and window-direction rules;
4. retain the stop indices as outcome evidence;
5. return a grid with fixed dimensions and stable indexing.

A visible cell MUST be derived from its reel's selected stop and strip order. Cells on the same reel MUST NOT be independently sampled.

The core may offer an operation that accepts an RNG dependency and obtains stops itself, but the lower-level stop-to-grid operation must also accept explicit stop indices for deterministic tests and exhaustive analysis.

## 6. Evaluation ordering

For each physical spin, use this conceptual order:

1. validate the spin context and stake basis;
2. obtain or accept the reel stop indices;
3. construct the visible grid;
4. evaluate standard wins using the configured evaluator;
5. count visible Scatter symbols;
6. calculate standard and Scatter awards independently;
7. apply phase-specific multipliers to the award categories to which they explicitly apply;
8. derive bonus transitions from the trigger rules;
9. return a complete spin result with exact amounts and evidence.

The order is normative where it changes an outcome. Display order is not normative.

### 6.1 Standard-win precedence

A line or way MUST use the model's explicit symbol interpretation and award precedence. When a line/way admits multiple Wild substitutions, the declared single-best-award rule applies in the reference profiles. The same visible cells MUST NOT create multiple interpretations of one line/way award unless a future evaluator explicitly defines additive interpretations.

Different paylines or All Ways combinations are independent award paths. They may share visible cells and still pay independently where the selected evaluation mode specifies that behavior.

### 6.2 Scatter precedence

Scatter counting is performed over the complete visible grid, not once per line or way. Scatter awards are independent of standard line/way awards when the model declares them additive.

Scatter count and trigger status MUST be retained even when the Scatter award is zero, because they are required for metrics and auditability.

## 7. Paid-round and bonus semantics

A **paid round** begins with one paid base spin and includes every feature spin or bonus sequence triggered by that base spin, until the model-defined terminal state is reached.

For the current reference Free Spins rules:

- the base spin consumes the paid stake once;
- the base spin may award a fixed number of Free Spins;
- each Free Spin creates a new physical spin outcome using the same pinned model version;
- Free Spins consume no additional paid stake;
- Free Spin awards are added to the originating paid round;
- Free Spins do not retrigger;
- Scatter may pay during Free Spins but does not award more Free Spins;
- Free Spin standard-win multipliers do not apply to Scatter awards;
- the original paid stake remains the stake basis for Scatter awards in the bonus sequence.

A session MUST NOT begin another paid round while the previous paid round is unresolved, unless a future explicit concurrency model is designed.

## 8. Exact arithmetic contract

### 8.1 No binary floating point in payout-critical paths

Binary floating-point values MUST NOT be used for:

- probability weights that determine selection;
- stake allocation;
- line/way stake division;
- paytable multipliers;
- payout scaling;
- individual award calculation;
- balance ledger entries;
- RTP numerator or denominator accumulation.

### 8.2 Rational values

The mathematical kernel SHOULD use normalized exact rational values for amounts and probability expressions. A rational value has:

- an integer numerator;
- a positive integer denominator;
- a greatest-common-divisor-normalized representation;
- a canonical zero representation.

Addition, multiplication, comparison, and division MUST preserve exactness. Division by zero and configured precision/resource limits MUST produce explicit errors.

A model may use integer weights for discrete probability sources. Probabilities are derived as exact ratios of weights or equally likely state counts.

### 8.3 Compiled arithmetic plan

A validated Model Snapshot SHOULD be compiled into an immutable `ModelExecutionPlan` bound to the snapshot hash and Mathematical Engine build.

The plan may precompute:

- integer-encoded reel strips and symbol IDs;
- validated paylines or All Ways iteration metadata;
- normalized paytable lookup tables;
- a model-specific common denominator for stake and payout factors;
- exact integer payout coefficients;
- feature transition tables and bounded execution limits;
- exact-analysis helper tables.

Where all model values can be represented under a common denominator, the interactive/simulation hot path SHOULD use checked integer arithmetic in compiled model units. Compilation MUST prove that the configured integer width cannot overflow for the supported single-spin and round payout bounds. If the fast path cannot prove safety, it MUST use an arbitrary-precision fallback or reject the definition under an explicit resource policy.

The compiled plan is derived data, not a user-authored model and not a new source of mathematical truth. Its identity includes the Model Snapshot hash, schema version, engine build, and compiler-plan version. Game execution and simulation MUST use equivalent plan semantics.

### 8.4 Formatting and quantization

Rounding is a presentation or settlement policy, never an evaluator shortcut. The system MUST distinguish:

- exact mathematical amount;
- internal compiled integer amount and its exact scale;
- posted virtual-ledger amount, if quantization is required;
- formatted display string.

The quantization scale and rounding mode must be explicit, versioned where they affect the account balance, and tested. Intermediate All Ways payouts MUST NOT be rounded individually.

The initial design SHOULD retain exact rational amounts through aggregation and define one explicit account-settlement quantization boundary. If the chosen virtual-balance representation can preserve rationals exactly, no quantization is required.

## 9. Result contract

A completed physical Spin Outcome SHOULD contain at least:

- model version identifier and definition hash;
- geometry identifier;
- physical spin index within the paid round;
- spin phase (`BASE` or a named bonus phase);
- reel stop indices;
- visible grid;
- evaluation mode;
- ordered standard-win details;
- Scatter count and Scatter award;
- feature transition before and after the spin;
- exact total payout for that physical spin;
- RNG algorithm/version and outcome evidence reference;
- mathematical-engine version.

A completed Game Round SHOULD contain:

- paid stake;
- base-spin outcome;
- all bonus outcomes;
- total standard awards;
- total Scatter awards;
- total bonus awards, if separately defined;
- total payout;
- net result;
- round completion status;
- pinned model version and definition hash.

All derived totals MUST equal the sum of their components under exact arithmetic.

## 10. Stable ordering and determinism

When the output includes collections, their order MUST be stable. Recommended canonical order:

1. reels left to right;
2. rows top to bottom;
3. paylines by canonical model-definition index;
4. All Ways tuples in lexicographic row-index order;
5. paying symbols by stable symbol identifier;
6. feature transitions by execution order.

Stable ordering is required for snapshot tests, reproducible reports, and hashing. It MUST NOT change the mathematical aggregate.

## 11. Capability declarations

The Mathematical Core MUST expose a versioned capability declaration. A Model Definition can be validated or published only if its required capabilities are supported.

Capabilities SHOULD be granular, for example:

- circular reel strips;
- independent uniform reel stops;
- fixed paylines;
- All Ways;
- Wild substitution;
- Scatter awards;
- non-retriggerable Free Spins;
- exact finite-state enumeration;
- exact rational payout calculation;
- Monte Carlo simulation.

Future capabilities such as cascading reels, cluster evaluation, or retriggerable bonus chains require separate capability identifiers and test coverage.

## 12. Error behavior

The core MUST distinguish at least:

- invalid model definition;
- unsupported rule/capability;
- invalid geometry or stop index;
- invalid stake context;
- invalid feature state transition;
- exact-arithmetic/resource-limit exceeded;
- unsupported exact-analysis request;
- internal invariant violation.

An unsupported exact-analysis request MUST NOT be reported as a successful approximate result. An approximate method may be offered only when the caller explicitly requests or accepts it and the result is labelled accordingly.

## 13. Acceptance criteria

- [ ] Game execution and simulation use the same evaluator and payout rules.
- [ ] The core has no hidden I/O or global RNG dependency.
- [ ] Explicit stop indices reproduce the same visible grid.
- [ ] Standard wins, Scatter, bonuses, and total payout are independently inspectable.
- [ ] Exact arithmetic is used throughout payout-critical calculations.
- [ ] Free Spins remain part of their originating paid round.
- [ ] Stable collection ordering is defined.
- [ ] Unsupported capabilities fail explicitly.
- [ ] Every result identifies the exact model and engine versions used.
