---
document_id: SLOT-LAB-TESTING-AND-ACCEPTANCE
document_version: 1.1.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: quality-strategy
---

# Testing and Acceptance Strategy

## 1. Purpose

This document defines the quality strategy for the Go mathematical core, application modules, persistence boundaries, worker system, and React client. Mathematical correctness is a release-blocking property, not merely a performance or UX concern.

## 2. Test layers

### 2.1 Mathematical unit tests

Test individual deterministic rules:

- circular reel-window construction;
- row/column indexing;
- unbiased bounded-integer mapping;
- payline validation and evaluation;
- All Ways enumeration and evaluation;
- Wild substitution and precedence;
- Scatter counting and threshold selection;
- stake basis and exact fractional allocation;
- payout scaling and multiplier order;
- bonus-state transitions and termination;
- exact rational arithmetic and normalization.

### 2.2 Golden/reference tests

The reference 3×5 and 3×3 definitions provide deterministic fixtures. Golden tests must verify:

- exact strip sequence and strip checksum;
- exact geometry and visible windows for selected stop tuples;
- canonical paylines and All Ways tuple enumeration;
- Scatter count distributions;
- exact base-game hit probabilities;
- reference expected payouts and calibrated RTP where all specified assumptions match;
- stable serialized outcome details.

Golden values are valid only for the exact immutable reel strips and rule versions in the corresponding model specification.

### 2.3 Property-based tests

Properties SHOULD include:

- every visible grid has the exact configured dimensions;
- each visible cell belongs to the correct circular strip window;
- every stop index is valid;
- paylines are unique and have one row per reel;
- All Ways count equals `rows^reels`;
- Scatter count is between zero and visible-cell count;
- payouts are non-negative where the model forbids negative awards;
- total payout equals the sum of payout components;
- bonus state machines terminate within their declared bound;
- exact arithmetic identities hold;
- evaluating the same snapshot/grid/context produces the same result.

### 2.4 Cross-consumer parity tests

Interactive game execution, exact analysis, and Monte Carlo simulation must use the same Mathematical Core rules.

A parity test suite should feed fixed model snapshots and explicit stop indices through the relevant consumers and compare their outcomes. Optimized simulation paths, if introduced, must be proven equivalent to the reference evaluator for the covered capability set.

### 2.5 RNG tests

- deterministic algorithm test vectors;
- counter/stream mapping tests;
- worker-count-independent reproducibility tests;
- bounded integer range tests;
- rejection-sampling correctness tests;
- statistical smoke tests for distribution defects;
- cryptographic RNG failure-path tests.

Statistical smoke tests do not replace a correct algorithm or a published statistical test battery.

### 2.6 Application and persistence integration tests

Test:

- draft revision conflicts;
- snapshot immutability and content hashes;
- stale validation rejection;
- publication eligibility;
- withdrawn version visibility;
- session version pinning;
- atomic session creation with exactly one initial VC grant from the versioned Demo Session Policy;
- rejection of client-supplied initial grant amounts and cross-session balance transfers;
- rollback of both session and initial grant when session creation fails;
- duplicate idempotency keys;
- concurrent session commands;
- atomic stake debit and round creation;
- exactly-once payout ledger posting;
- pre-outcome voiding with a compensating stake-reversal entry;
- prohibition of voiding a round after an official outcome has been committed;
- process restart during an active round;
- worker lease expiry and stale worker rejection;
- cancellation racing with completion;
- job retry and checkpoint recovery.

### 2.7 UI contract tests

The React client must render server-provided grids, win breakdowns, balances, validation reports, experiment metrics, and job status without recalculating game mathematics.

UI tests should verify that draft, validated, published, preview, and withdrawn states are clearly distinguished.

## 3. Mathematical acceptance tests

For each published model version, automated validation must include:

1. structural validation;
2. exact or explicitly classified probability analysis;
3. payout reconciliation;
4. bonus-state boundedness;
5. theoretical RTP calculation where supported;
6. independent Monte Carlo cross-check when applicable;
7. confidence/uncertainty reporting for sampled checks;
8. model/engine compatibility.

The acceptance tolerance for an exact mathematical value should be exact equality for rational representations. A displayed decimal comparison may use a documented formatting tolerance, but that tolerance must not hide a mathematical discrepancy.

For Monte Carlo tests, acceptance bands must be statistically justified and must not be selected after observing a failing result.

## 4. Model publication gate

A model version cannot be published merely because it renders in the editor or produces one valid spin.

Publication requires:

- a complete immutable snapshot;
- passing schema/structural/semantic/probability validation;
- supported engine capabilities;
- exact or explicitly accepted analytical coverage;
- valid stake/payout arithmetic;
- bounded feature transitions;
- a matching validation report;
- no unresolved blocking errors.

Warnings may be accepted only by explicit policy and acknowledgement. The publication record retains the warnings and acknowledgement metadata.

## 5. Performance testing

Measure separately:

- interactive spin latency;
- game-round completion latency including bonus sequences;
- exact-analysis duration for the reference geometries;
- Monte Carlo throughput by model/evaluator;
- worker queue latency;
- report generation time;
- PostgreSQL transaction latency under concurrent emulator and Math Lab usage.

Benchmark results must name the hardware, Go version, build settings, model hash, RNG algorithm, trial count, and measurement method.

Performance optimization must not change the mathematical outcome. Every optimized evaluator needs parity tests against the reference evaluator.

## 6. Failure and recovery testing

Inject failures at:

- before stake transaction commit;
- after stake commit but before first outcome persistence;
- after outcome persistence but before client acknowledgement;
- during bonus sequence;
- during round settlement;
- during job execution;
- during result aggregation;
- after report persistence but before job acknowledgement.

Verify idempotency, ledger reconciliation, state recovery, and absence of duplicate outcomes/payouts.

## 7. Definition of Done

A feature is complete only when:

- its specification is updated;
- domain invariants are implemented and tested;
- failure cases are covered;
- observability is added;
- authorization/resource limits are applied where relevant;
- API/client contracts are tested;
- documentation and model schema versions are updated;
- no existing published model changes behavior unexpectedly.

## 8. Release gates

A release is blocked by:

- any known payout or probability correctness defect;
- non-deterministic replay of deterministic experiments;
- inability to reproduce published model snapshots;
- double debit or double credit risk;
- unbounded worker/resource consumption;
- model publication bypassing required validation;
- undocumented model-schema or engine-compatibility changes.

## 9. Acceptance criteria

- [ ] All test layers are represented in the CI strategy.
- [ ] Reference models have golden tests.
- [ ] Mathematical outputs are reconciled exactly.
- [ ] Optimized execution is parity-tested.
- [ ] Session/accounting idempotency is integration-tested.
- [ ] Initial VC grant uniqueness, policy provenance, and atomic session creation are integration-tested.
- [ ] Worker recovery and cancellation are integration-tested.
- [ ] Publication gates are enforced by the backend.
- [ ] Performance benchmarks include reproducibility metadata.
- [ ] Correctness defects block release.
