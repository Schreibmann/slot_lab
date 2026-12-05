---
document_id: SLOT-LAB-NFR-AND-ROADMAP
document_version: 1.0.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: quality-attributes-and-delivery-roadmap
---

# Non-Functional Requirements and Delivery Roadmap

## 1. Purpose

This document defines quality attributes and a dependency-aware delivery roadmap for SLOT LAB. The product vision is full-featured, but implementation is staged so that mathematical correctness and immutable model semantics are established before broad UI and feature expansion.

## 2. Correctness

Correctness is the highest-priority quality attribute.

Requirements:

- one Mathematical Core defines game and analytical rules;
- payout-critical arithmetic is exact;
- every published model version is immutable;
- every report identifies its exact inputs and algorithm versions;
- RNG and deterministic simulation behavior are explicitly versioned;
- game accounting is idempotent and transactionally consistent;
- an optimized execution path must match the reference evaluator;
- probability changes are never driven by player/session history.

A performance optimization that changes an outcome is a correctness regression.

## 3. Performance

### 3.1 Interactive emulator

The system SHOULD provide responsive spin commands for the initial three-reel models. The exact target latency is a benchmark decision and must be established on declared reference hardware.

The initial performance acceptance exercise should measure:

- base spin evaluation latency;
- full paid-round latency for models with Free Spins;
- database persistence latency;
- p50/p95/p99 command latency under representative concurrent sessions.

The UI animation duration is independent of computation latency. The server result must be ready before the client reveals the authoritative result.

### 3.2 Math Lab

Large simulation jobs are asynchronous. Throughput must be reported as trials per second along with model, evaluator, RNG, hardware, and build metadata.

The initial reference benchmark suite SHOULD include:

- 100,000 paid rounds;
- 1,000,000 paid rounds;
- 10,000,000 paid rounds;
- exact enumeration of the 1,000,000 stop triplets for the specified 3×5 and 3×3 reference geometries.

These are benchmark workloads, not guaranteed completion-time promises. Resource caps remain configurable.

### 3.3 Isolation

Heavy simulations must not starve interactive game requests. Reserve execution capacity or use separate bounded concurrency budgets for interactive and background work.

## 4. Scalability

Initial target is one application deployment on one node with a bounded worker pool and PostgreSQL. The code and data boundaries should allow later vertical scaling and, if justified, extraction of worker execution into additional processes.

The architecture must not require distributed infrastructure for the initial product. Kafka, RabbitMQ, NATS, Redis, Kubernetes, and microservices are not baseline requirements.

## 5. Availability and recovery

SLOT LAB is initially a single-deployment research/emulation application, not a financial transaction service. Nevertheless:

- committed session state and outcomes must survive process restart;
- queued jobs must remain durable;
- expired worker leases must be recoverable;
- PostgreSQL backups must be restorable;
- active round recovery must not duplicate stakes or payouts;
- published definitions and completed reports must remain immutable.

An explicit product uptime objective may be selected later based on deployment context.

## 6. Maintainability

- Domain rules must be separated from transport, database, and UI concerns.
- Model-definition schema changes must be versioned.
- Capability declarations must make engine support explicit.
- Mathematical rules must have written specifications and executable reference tests.
- Architecture decisions must be recorded with rationale and status.
- No low-level dependency choice should bypass the contracts in this package.

## 7. Usability

Math Lab must make the difference between draft, validated, published, withdrawn, and preview states obvious.

The Model Builder should explain invalid configuration fields and show the implications of changes using analysis results. It must not imply that a target RTP, volatility label, or maximum win is guaranteed without evidence.

The Emulator must clearly identify the selected model/version and distinguish virtual balance from money. No cash value or real-money terminology should be introduced.

## 8. Compatibility and portability

The deterministic RNG algorithm, model schema, canonical snapshot format, and mathematical engine semantics must be versioned independently from the Go compiler version.

Published models must either remain executable by the active engine or be marked incompatible with an explicit migration/compatibility path. They must never be silently interpreted using changed semantics.

## 9. Delivery roadmap

### Phase 0 — Specification and mathematical baseline

Deliverables:

- approved product boundaries and terminology;
- Domain Model and lifecycle definitions;
- Model Definition Contract;
- Mathematical Core Contract;
- RNG and exact arithmetic contracts;
- reference 3×5 and 3×3 model fixtures;
- acceptance values and test vectors.

Exit criteria:

- all key definitions are unambiguous;
- all reference model fixtures pass an independent mathematical review;
- no unresolved contradiction exists between model specs and architecture contracts.

### Phase 1 — Mathematical Core foundation

Deliverables:

- exact rational arithmetic primitives;
- model-definition parser/validator;
- reel strip and visible-grid logic;
- Paylines and All Ways evaluators for supported geometries;
- Wild and Scatter rules;
- bounded Free Spins state machine;
- payout aggregation;
- deterministic unit/property/golden tests.

Exit criteria:

- the core is independent of HTTP and PostgreSQL;
- game evaluation can be driven entirely by explicit stop indices;
- reference calculations match the model specifications exactly.

### Phase 2 — Persistence and Model Builder lifecycle

Deliverables:

- PostgreSQL persistence for model identity and drafts;
- revision control and optimistic concurrency;
- canonical immutable snapshots and content hashes;
- validation reports;
- Model Version creation;
- publication and withdrawal lifecycle;
- template/clone workflows.

Exit criteria:

- a user can build, save, validate, version, publish, and withdraw a model;
- a published definition cannot be mutated;
- stale validation cannot publish a changed draft.

### Phase 3 — Math Lab analytical workflow

Deliverables:

- exact analysis for supported finite state spaces;
- RTP and payout-component reporting;
- hit-frequency and bonus metrics;
- volatility/distribution metrics where supported;
- fixed payout-scale calibration;
- analysis reports bound to immutable snapshots.

Exit criteria:

- target/theoretical/empirical metrics are distinctly represented;
- analytical report metrics reconcile and have evidence/method labels.

### Phase 4 — Simulation Jobs and Monte Carlo

Deliverables:

- deterministic versioned simulation RNG;
- durable job lifecycle;
- bounded worker pool;
- stable trial indexing and partition-independent reproducibility;
- cancellation, restart, and progress handling;
- statistically sound aggregation and report generation.

Exit criteria:

- reruns match for identical experiment inputs;
- results do not depend on worker count;
- worker failure does not corrupt or falsely complete a report.

### Phase 5 — Slot Emulator

Deliverables:

- published model catalog;
- session creation with model-version pinning;
- virtual balance and immutable ledger;
- paid rounds and feature-spin lifecycle;
- idempotent commands;
- server-authoritative outcomes;
- history and read-only replay.

Exit criteria:

- duplicate and concurrent commands cannot duplicate outcomes/accounting;
- sessions survive reconnect and process restart;
- all game outcomes use the shared Mathematical Core.

### Phase 6 — Product integration and hardening

Deliverables:

- complete React Model Builder workflows;
- Math Lab dashboards and report comparison;
- Emulator visual experience and history;
- export/import of declarative definitions under an explicit format;
- observability, security, performance and restore validation.

Exit criteria:

- all release gates in the Testing and Acceptance specification pass.

### Phase 7 — Advanced mathematical features

Candidate features, each requiring separate mathematical specifications and capability/version support:

- Cluster Pays;
- Cascading/Tumbling Reels;
- expanding or sticky Wild;
- retriggerable or branching bonus states;
- variable reel heights / Megaways-like mechanics;
- progressive virtual jackpot models;
- multi-stage bonus games;
- sensitivity analysis and parameter optimization.

These are not implied to be part of the initial v1 engine. Their addition must not weaken current model determinism or compatibility.

## 10. Critical path

The critical dependency sequence is:

```text
Domain Model
  -> Model Definition Contract
    -> Mathematical Core Contract
      -> Exact Arithmetic + RNG
        -> Core Evaluators and Feature Rules
          -> Validation and Exact Analysis
            -> Model Versioning and Publication
              -> Simulation Jobs
                -> Emulator Sessions
                  -> Full UI Integration
```

The team may develop UI prototypes in parallel, but no client calculation may become the source of truth for game mathematics.

## 11. Deferred decisions

The following are intentionally not selected in this package:

- exact Go HTTP framework;
- ORM/query-builder choice;
- database migration tool;
- authentication provider and multi-user identity model;
- UI component library and chart library;
- exact API route naming and wire-format details;
- deployment packaging and operating-system service manager;
- final simulation worker count and benchmark hardware;
- object storage for large report artifacts;
- exact model-import/export compatibility policy.

Each decision must be made when required by the relevant implementation phase and recorded in the Architecture Decision Log.

## 12. Acceptance criteria

- [ ] Correctness is prioritized over optimization.
- [ ] Interactive and background workloads have separate resource budgets.
- [ ] Performance is measured with reproducible benchmarks.
- [ ] The single-node deployment can recover persisted state.
- [ ] The roadmap follows the mathematical correctness critical path.
- [ ] Advanced mechanics require new formal specifications.
- [ ] Deferred decisions are not accidentally treated as approved technology choices.
