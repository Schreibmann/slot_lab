---
document_id: SLOT-LAB-EXPERIMENT-AND-GAME-SESSION-LIFECYCLES
document_version: 1.1.0
project: SLOT-LAB
language: en
status: domain-workflow-specification
normative: true
scope: experiment-and-emulator-session-lifecycles
related_documents:
  - ARCHITECTURE_CONCEPT.md
  - DOMAIN_MODEL.md
  - MODEL_LIFECYCLE_AND_PUBLISHING.md
  - 05_MATHEMATICAL_CORE_CONTRACT.md
  - 06_RNG_AND_REPRODUCIBILITY.md
  - 07_ANALYTICS_AND_STATISTICAL_CONTRACT.md
  - 08_SIMULATION_ENGINE_AND_JOB_CONTRACT.md
  - 09_GAME_EXECUTION_AND_SESSION_CONTRACT.md
  - 11_PERSISTENCE_AND_CONSISTENCY_CONTRACT.md
---

# SLOT LAB — Experiment and Game Session Lifecycles

## 1. Purpose

This document defines the conceptual lifecycles and invariants for two major SLOT LAB workflows:

- interactive virtual game sessions in Slot Emulator;
- analytical and simulation experiments in Math Lab.

Both workflows use the same mathematical core, but they have different goals, execution constraints, RNG policies, and result semantics.

This document does not prescribe API endpoints, database tables, worker libraries, or exact Go implementation structures.

## 2. Shared Input Contract

Both gameplay and experiments must execute against an immutable mathematical input:

- a published Model Version for ordinary gameplay;
- an immutable draft snapshot for explicit preview or an experiment;
- an Engine Build that identifies the mathematical semantics used;
- a compatible model-definition schema.

Neither workflow may read a mutable draft during execution. If a draft is edited after a session or experiment starts, the running operation continues to use its captured snapshot.

## 3. Game Session Lifecycle

### 3.1. Session creation

A standard session is created from one eligible published Model Version. At creation, it captures:

- session mode (`STANDARD`);
- Model Version identifier and content hash;
- compatible Engine Build reference;
- initial virtual balance in VC, derived from one session-initial ledger grant;
- selected stake policy and allowed stake values;
- initial session state;
- creation timestamp and other applicable metadata.

An experimental preview session follows the same snapshot-pinning principle but captures an immutable draft snapshot and is marked `PREVIEW`.

Session creation MUST atomically create exactly one `SESSION_INITIAL_VC_GRANT` ledger entry under the active platform-managed, versioned Demo Session Policy and initialize the balance projection from that entry. The client cannot choose or increase the grant; each session receives an isolated allowance and no balance transfer between sessions is supported. This is a system-issued non-monetary allowance, not a deposit, purchase, or payment. A failed transaction leaves no partial session or grant.

### 3.2. Session states

Conceptual states:

- `ACTIVE` — accepts valid gameplay commands;
- `PAUSED` — retains its state but rejects spin commands;
- `CLOSED` — terminal; history remains readable.

The exact UI transitions are outside this domain specification, but the server must enforce valid state transitions.

### 3.3. Spin command acceptance

A spin command is valid only when:

- the session exists and is `ACTIVE`;
- the command references the correct session;
- there is no conflicting unresolved round;
- the requested stake is permitted by the pinned Model Version and session configuration;
- the virtual balance is sufficient under the model's stake rules;
- the command has a valid idempotency identity.

The client must not submit authoritative stop positions, winning combinations, payouts, or resulting balances.

### 3.4. Game Round semantics

A Game Round represents one paid stake and all feature activity attributed to that paid stake.

A round may contain:

- one paid Spin Outcome;
- zero or more Free Spin outcomes;
- additional bonus outcomes when explicitly defined by the model;
- the accumulated payout attributed to the initiating paid stake.

A free spin does not incur a new paid stake unless a future, explicitly approved model feature defines a separately paid feature. Such paid feature purchases are outside the current product boundary.

The model's RTP accounting convention must specify how bonus payouts are attributed to the triggering paid round.

### 3.5. Round execution and settlement

Conceptual round states:

- `ACCEPTED` — stake and command have been accepted;
- `RESOLVING` — paid and bonus outcomes are being computed;
- `SETTLED` — all round outcomes are resolved and accounting is final;
- `VOIDED` — voided before any official outcome was committed, with a compensating stake-reversal ledger entry;
- `FAILED` — resolution failed and requires explicit recovery.

The implementation may resolve a round synchronously and avoid persisting an intermediate `RESOLVING` state. However, the semantic guarantees of atomicity and recovery remain required. A round with a committed Spin Outcome must be resumed and settled; it cannot be silently voided. The detailed settlement and void policy is defined in `09_GAME_EXECUTION_AND_SESSION_CONTRACT.md`.

### 3.6. VC accounting

The session tracks a virtual balance in VC. All values use the exact domain amount representation and rounding policy.

The round accounting policy must explicitly define:

- when the paid stake is debited;
- when each payout or accumulated payout is credited;
- how Free Spins are accounted for;
- how failed or interrupted round resolution is recovered;
- how fractional stake allocation is represented.

The domain must prevent both duplicate stake debits and duplicate payout credits. The authoritative state transition is server-side.

### 3.7. Idempotency and concurrency

A repeated delivery of the same command identity must return or resolve to the original outcome and must not create another paid round.

Two concurrent spin commands for the same session must not both advance the same session sequence or race to update the same balance. Commands must be serialized or guarded by an equivalent concurrency rule.

Each settled round has a unique, monotonically ordered sequence within the session.

### 3.8. Outcome evidence and replay

A Spin Outcome should retain enough non-secret evidence to reconstruct its visible grid and evaluate the result under the pinned Model Version. For circular reel strips this may include resolved stop positions.

The system must not expose runtime RNG secrets or internal RNG state to the client. Replayability of an outcome does not require disclosure of those secrets; the stored resolved outcome evidence is sufficient for presentation and verification against the model.

## 4. Experiment Lifecycle

### 4.1. Experiment purpose

An Experiment is a durable request to compute one or more analytical or statistical results against immutable model inputs.

Conceptual experiment types:

- `EXACT_ANALYSIS` — exact enumeration or mathematically exact derivation when feasible;
- `ANALYTICAL_APPROXIMATION` — a documented numerical or approximate method;
- `MONTE_CARLO` — sampled outcome simulation;
- `MODEL_COMPARISON` — compare two or more immutable model snapshots;
- `SENSITIVITY_ANALYSIS` — analyze parameter changes, when specified and supported.

The type and method used must be explicit in the report.

### 4.2. Experiment creation

An experiment captures:

- experiment type;
- one or more immutable model snapshot references;
- model snapshot hashes;
- model-definition schema versions;
- Engine Build reference;
- analysis or simulation method;
- all method-specific parameters;
- expected sample count, if applicable;
- RNG algorithm and version, when randomness is used;
- seed or deterministic stream identity, when applicable;
- creation metadata.

An experiment must not depend on a live mutable draft. A request based on a draft first captures an immutable snapshot.

### 4.3. Experiment states

Conceptual states:

- `QUEUED` — accepted and awaiting execution;
- `RUNNING` — computation is in progress;
- `CANCEL_REQUESTED` — cancellation has been requested;
- `COMPLETED` — computation and result aggregation finished successfully;
- `CANCELLED` — computation stopped through an accepted cancellation;
- `FAILED` — computation failed and a failure result is available.

Terminal states are immutable. Re-running an experiment creates a new experiment identity.

### 4.4. Execution and worker coordination

A long-running experiment is executed outside the request-response path. The initial architecture uses a bounded worker pool within the single deployment.

The worker pool must:

- enforce configured concurrency and resource limits;
- keep interactive gameplay responsive;
- support progress reporting;
- support controlled cancellation;
- aggregate partial results deterministically where required;
- record execution failures and recovery state;
- use the same mathematical core as interactive gameplay.

The number of workers, scheduling policy, chunk size, and persistence strategy are detailed implementation decisions.

### 4.5. Deterministic Monte Carlo requirements

A deterministic Monte Carlo experiment must record:

- PRNG algorithm and version;
- seed or complete stream identity;
- seed expansion or substream derivation policy if work is partitioned;
- iteration count;
- model snapshot hash;
- Engine Build;
- all simulation parameters.

Parallel partitioning must not make a nominally reproducible experiment depend unknowably on worker scheduling. The deterministic stream allocation or substream derivation must be specified so that the same experiment inputs produce the same sequence of logical trials, or the report must explicitly state the narrower reproducibility guarantee.

A runtime cryptographically secure RNG is separate from deterministic Monte Carlo RNG. The runtime RNG must not be seeded by user-provided values in ordinary gameplay.

### 4.6. Simulation aggregation

Partial worker results must be combined using mathematically valid aggregation rules. Averages, variances, higher moments, histograms, percentiles, and confidence intervals cannot be combined by arbitrary averaging of worker summaries.

Where exact aggregation is impossible from partial summaries, workers must emit sufficient statistics or bounded result data for a correct global calculation.

### 4.7. Experiment report contents

A completed report should include, as applicable:

- experiment identifier and type;
- model identity, version or snapshot hash;
- Engine Build and schema versions;
- analysis method;
- RNG algorithm/version/seed metadata for sampled experiments;
- number of trials or enumerated states;
- total paid stake and total payout, where relevant;
- theoretical RTP, empirical RTP, or both, with method labels;
- hit frequency;
- bonus trigger and feature frequencies;
- mean, variance, and standard deviation of payout;
- selected percentiles and maximum observed payout;
- confidence interval or uncertainty estimate for empirical metrics;
- warnings about rare events or insufficient sample size;
- execution duration and completion status.

The report must not imply that a maximum observed payout is a theoretical maximum unless the full payout space has been proven and evaluated.

### 4.8. Exact versus sampled metrics

The report must identify each metric as one of:

- exact analytical value;
- exact exhaustive-enumeration value;
- analytical approximation with a declared method and error/precision description;
- empirical simulation estimate with sample size and uncertainty.

A sample result that is close to target RTP does not prove that the theoretical RTP is correct. Rare high payouts can make an empirical RTP estimate highly unstable, even over large samples.

## 5. Comparing Models

A Model Comparison Experiment may take multiple immutable model snapshots as inputs.

For a meaningful comparison, the report must identify differences in:

- geometry;
- probability source and reel definitions;
- evaluation mode;
- stake basis;
- payout rules;
- bonus and feature rules;
- engine compatibility.

Where a common-random-number comparison is supported, the experiment may use matched deterministic random streams to reduce sampling noise. The report must disclose the comparison method and must not imply that matched streams make two different probability spaces identical.

Metrics must be normalized carefully when stake bases differ. Comparisons should use clearly defined units such as payout per paid VC staked, not raw payout amounts with inconsistent stake definitions.

## 6. Cancellation and Failure Semantics

Cancellation is cooperative. A worker stops at a safe checkpoint, records completed work, and marks the experiment `CANCELLED` only when the cancellation has been applied.

A cancellation request must not relabel already completed work as a successful complete experiment. Partial outputs may be retained as diagnostic artifacts but must be clearly marked incomplete.

A failed experiment records the failure reason and available diagnostics. Retrying creates a new experiment or an explicitly linked retry record; it must not overwrite the failed experiment's history.

## 7. Persistence and Recovery Requirements

The implementation must define durable behavior for accepted jobs:

- an accepted experiment must not disappear silently after process restart;
- a worker interruption must leave a detectable non-terminal state;
- recovery must either resume safely or mark the experiment failed/aborted with a reason;
- completed reports must remain immutable and available;
- a repeated spin command must not duplicate a game round after restart;
- session balance and round state must remain consistent.

The exact recovery mechanism is a later implementation decision. These domain guarantees are required regardless of mechanism.

## 8. Shared Mathematical Semantics

The following logic must be shared between interactive gameplay and experiments:

- resolving reel stops to a grid;
- evaluation of Paylines, All Ways, or other selected modes;
- Wild and Scatter semantics;
- bonus trigger and continuation rules;
- stake allocation;
- payout calculations;
- round-level bonus attribution.

Analytical routines may use optimized mathematical derivations, but they must describe the same model semantics and be validated against reference examples and simulation where appropriate.

## 9. Acceptance Criteria

### Game sessions

- [ ] A standard session pins one published Model Version.
- [ ] A preview session pins one immutable draft snapshot and is visibly distinct.
- [ ] The server owns outcome selection and VC accounting.
- [ ] Session creation atomically creates exactly one non-monetary initial VC grant ledger entry.
- [ ] One paid round includes all bonus outcomes attributed to its initiating paid stake.
- [ ] Spin commands are idempotent.
- [ ] Concurrent commands cannot corrupt balance or round ordering.
- [ ] Settled rounds and outcomes are immutable.
- [ ] A result can be replayed from its model reference and stored outcome evidence without exposing RNG secrets.

### Experiments

- [ ] Every experiment captures immutable model input snapshots.
- [ ] Every experiment records its Engine Build and method.
- [ ] Deterministic simulations record RNG algorithm/version and seed or stream identity.
- [ ] Long-running experiments execute through bounded background workers.
- [ ] Progress, cancellation, failure, and completion states are distinguishable.
- [ ] Aggregated statistics are mathematically valid across worker partitions.
- [ ] Reports distinguish exact, approximate, and empirical values.
- [ ] Empirical metrics include sample size and uncertainty information where applicable.
- [ ] Completed reports cannot be silently overwritten by retries.
