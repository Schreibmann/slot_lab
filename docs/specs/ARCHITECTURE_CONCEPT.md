---
document_id: SLOT-LAB-ARCHITECTURE-CONCEPT
document_version: 1.5.0
project: SLOT-LAB
language: en
status: architecture-baseline
normative: false
architecture_style: modular-monolith
backend_language: Go
frontend: React-TypeScript
deployment: single-node-single-deployment
primary_database: PostgreSQL
real_money_features: false
related_documents:
  - 03_MODEL_BUILDER_FUNCTIONAL_CONTRACT.md
  - DOMAIN_MODEL.md
  - MODEL_LIFECYCLE_AND_PUBLISHING.md
  - EXPERIMENT_AND_GAME_SESSION_LIFECYCLES.md
  - 04_MODEL_DEFINITION_CONTRACT.md
  - 05_MATHEMATICAL_CORE_CONTRACT.md
  - 06_RNG_AND_REPRODUCIBILITY.md
  - 07_ANALYTICS_AND_STATISTICAL_CONTRACT.md
  - 08_SIMULATION_ENGINE_AND_JOB_CONTRACT.md
  - 09_GAME_EXECUTION_AND_SESSION_CONTRACT.md
  - 10_APPLICATION_BOUNDARIES_AND_API_CONTRACT.md
  - 11_PERSISTENCE_AND_CONSISTENCY_CONTRACT.md
  - 12_SECURITY_RELIABILITY_AND_OBSERVABILITY.md
  - 13_TESTING_AND_ACCEPTANCE.md
  - 14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md
  - 15_ARCHITECTURE_DECISION_LOG.md
  - 16_FRONTEND_OFFLINE_MATHCORE.md
  - 17_FRONTEND_VERCEL_DEPLOY.md
---

# SLOT LAB — Architecture Concept

## 1. Purpose

This document defines the high-level architecture direction for SLOT LAB. It establishes product boundaries, major responsibilities, architectural principles, and the intended relationship between the Slot Emulator and Math Lab.

SLOT LAB is a server-authoritative slot-machine emulator and mathematical research environment. It is intended to let users create mathematical models, validate and analyze them, publish immutable model versions, run those versions in the emulator, and conduct reproducible statistical experiments.

This document is intentionally conceptual. It does not prescribe Go package layout, concrete libraries, HTTP routes, API schemas, SQL DDL, database indexes, deployment manifests, or low-level algorithms. Those decisions belong to later design specifications.

The domain entities and invariants are defined in `DOMAIN_MODEL.md`. Model-definition semantics are defined in `04_MODEL_DEFINITION_CONTRACT.md`; the shared mathematical behavior is defined in `05_MATHEMATICAL_CORE_CONTRACT.md`. RNG, analytics, simulation jobs, game execution, application boundaries, persistence, security, testing, and delivery requirements are defined in the remaining linked specifications. Geometry-specific mathematical fixtures are located in `models/`.

## 2. Confirmed Architecture Preferences

| Concern | Decision |
|---|---|
| Backend and computational core | Go |
| Frontend | React + TypeScript |
| Backend style | Modular monolith |
| Deployment | One application deployment on one node initially |
| Background computation | Bounded in-process or co-deployed worker pool |
| Primary database | PostgreSQL |
| Game outcome authority | Server when reachable; local TS 3×5 mirror only when API unreachable (ADR-024) |
| Mathematical analysis | Server-side (Go) |
| Large simulations | Server-side background jobs |
| Client responsibility | Interaction, animation, visualization, presentation; offline play-path eval for reference 3×5 only |
| Offline UI shell | Emulator `/play` only — hide Model Builder and Math Lab |
| Economy | Virtual credits only (`VC`) |

### 2.1. Meaning of single deployment

Single deployment means that the initial product is operated as one application deployment on one host or node, with PostgreSQL as its persistent datastore. It does not mean that the codebase has no internal boundaries.

The initial system should be a modular Go application with clearly separated domain areas and a bounded worker pool for long-running computations. API handling, application use cases, the mathematical core, and job coordination may run within the same deployment while remaining logically separated.

Independent microservices, distributed worker clusters, message brokers, Kubernetes, and independently scaled services are not initial requirements. They may be considered later only when measured operational needs justify them.

## 3. Product Vision

SLOT LAB has two equally important product areas: the Slot Emulator and Math Lab. They share the same mathematical rules but serve different workflows.

### 3.1. Slot Emulator

The emulator provides an interactive environment for running virtual slot-machine sessions. It is expected to support:

- creating and managing virtual game sessions;
- selecting a published mathematical model version;
- selecting a supported game geometry and stake configuration;
- initializing each session with one server-issued non-monetary VC demo allowance under a versioned Demo Session Policy;
- maintaining a virtual balance denominated in VC through an auditable immutable ledger;
- executing spins and any bonus sequences defined by the selected model;
- displaying reels, symbols, evaluated wins, payouts, and session history;
- inspecting the details of a completed round;
- replaying a recorded outcome using its stored model version and outcome evidence;
- continuing interactive play for builtin reference 3×5 profiles when the lab API is unreachable, using the TypeScript play-path math mirror (non-durable, clearly labeled offline sessions).

The emulator is not a real-money gambling product. VC has no monetary value and cannot be purchased, transferred, redeemed, or withdrawn. Offline local sessions do not replace server authority for published play, analysis, or persistence.

### 3.2. Math Lab

Math Lab is a model-authoring and mathematical-research environment. It is not merely a dashboard for viewing simulation statistics.

Math Lab includes the following capabilities:

- **Model Builder:** create a model from scratch, from a built-in template, or by copying an existing draft or version;
- edit supported geometry and ordered circular reel strips (including design-time tooling that generates strips from integer symbol weights), symbol definitions, evaluation rules, paytables, stake rules, and feature rules;
- save incomplete work as drafts;
- validate a precise draft revision before it can be published;
- calculate theoretical metrics where an exact or defensible analytical method is available;
- run Monte Carlo simulations and other explicitly identified experiments;
- compare model versions and configurations;
- inspect RTP, hit frequency, bonus frequency, payout distributions, volatility, percentiles, and uncertainty estimates;
- publish validated immutable model versions to the emulator catalog;
- export model definitions and experiment reports.

A target RTP is a design target or calibration constraint, not proof of the model's achieved RTP. The product must distinguish target values, analytically calculated values, and empirically estimated values.

### 3.3. Model Builder as a first-class product capability

Model Builder is a central workflow in Math Lab. A user must be able to define a model without writing or uploading executable code.

The editable model definition is declarative. It describes the probability space and game rules through validated data structures. User-supplied configuration must never be executed as arbitrary code.

The builder should help the user understand the effects of configuration changes by presenting validation feedback and available analytical or simulation results. It must not claim that a requested RTP or volatility target has been achieved unless the relevant calibration and validation procedures have actually completed.

### 3.4. Using Math Lab models in the emulator

The intended workflow is:

1. A user creates a model or starts from a template or existing version.
2. The user edits and saves a draft.
3. The exact draft revision is validated and analyzed.
4. A validated immutable model version is created.
5. The user publishes the version to the emulator catalog.
6. The emulator lists eligible published versions.
7. A new game session pins one exact model version for its lifetime.

Editing a published model never changes that published version. Changes are made in a new draft and result in a new version. Existing sessions and experiments remain attached to the version or snapshot with which they started.

An explicitly labelled experimental preview may run an unpublished draft snapshot. Such a preview must remain distinguishable from a normal emulator session and must never silently turn into a published-model session.

## 4. Product Boundaries

### 4.1. In scope

- virtual slot-machine emulation;
- virtual balances and stakes in VC;
- the currently specified 3×5 and 3×3 geometries, where the notation means `reel_count × visible_row_count`;
- supported win-evaluation modes such as Paylines and All Ways;
- Wild, Scatter, Free Spins, multipliers, and other features when explicitly defined by a model;
- model creation, editing, validation, versioning, publication, and catalog discovery;
- exact or approximate mathematical analysis with explicit method labels;
- reproducible simulations and statistical reports;
- persistence of drafts, immutable model versions, sessions, rounds, experiments, and reports.

### 4.2. Out of scope

- deposits, payments, purchases, cash-out, or conversion of VC to money;
- real-money wagers or financial settlement;
- integrations with casinos, betting platforms, or physical gaming machines;
- control of real gaming hardware;
- prediction of, or influence over, outcomes in external gambling products;
- operator tooling for a real casino.

Any future change to these boundaries requires a separate product, security, regulatory, and architecture review.

## 5. Architectural Principles

### 5.1. Server-authoritative execution

The server is the sole authority for:

- selecting runtime reel stops;
- constructing the official result grid;
- evaluating wins and features;
- calculating payouts;
- issuing a session's initial demo allowance and updating the virtual balance through the ledger;
- advancing bonus state;
- committing game-round results;
- producing authoritative experiment results.

The client presents server results. It may perform presentation-only calculations, such as animation interpolation, number formatting, or highlighting coordinates already returned by the server. It must not be a second implementation of game rules.

### 5.2. One shared mathematical core

Interactive game execution, exact mathematical analysis, and Monte Carlo simulation must use the same domain definitions for geometry, symbols, reel strips, evaluation rules, paytables, and features.

The simulation worker must not contain a separate or simplified payout implementation. Performance optimizations are allowed only when their results are proven equivalent to the reference mathematical rules.

### 5.3. Immutable model versions

A published model version is immutable. It includes or unambiguously references the complete probability-affecting definition and the compatibility requirements of the mathematical engine.

A change to any probability-affecting field requires a new version. Existing game sessions, reports, and experiments continue to reference their original immutable version or snapshot.

### 5.4. Reproducibility

Every experiment must record enough information to identify its exact inputs and computational method, including:

- model version or immutable draft snapshot;
- model-definition schema version;
- mathematical-engine build/version;
- RNG algorithm and version;
- seed or deterministic stream identity for seeded experiments;
- experiment parameters and sample size;
- analysis method and relevant precision settings.

Runtime cryptographic randomness and deterministic simulation randomness are separate use cases. A runtime RNG secret or internal state must not be exposed to the client. A recorded outcome may be replayed from its resolved outcome evidence, such as reel stop positions, without revealing secret RNG state.

### 5.5. Exactness before performance

Payout, stake, probability, and RTP-critical arithmetic use exact rational semantics as the canonical mathematical representation. A validated model may be compiled into an immutable execution plan that uses checked integer coefficients under a proven common denominator for performance.

The concrete Go numeric implementation, overflow limits, and any virtual-ledger quantization policy remain detailed implementation decisions. Every fractional stake allocation and payout must nevertheless have a defined exact interpretation; binary floating-point rounding is prohibited in payout-critical paths.

RTP is a mathematical expectation relative to paid stake under a documented accounting convention. It must not be presented as merely the average from one simulation run.

Floating-point values may be used for descriptive statistical estimates and visualization when accompanied by an explicit precision and uncertainty interpretation.

### 5.6. Explicit, non-adaptive model behavior

A model must explicitly define every rule that can affect an outcome or payout. Probabilities, reel weights, payout tables, and bonus rules must not adapt to a player's balance, previous outcomes, session duration, or interaction behavior.

Animation timing and client presentation state must never influence outcome selection.

### 5.7. Declarative model definitions

A model definition is validated data, not executable user code. The system must constrain supported model features to a documented set of declarative rules.

### 5.8. Separate authoring, validation, publication, and execution

Editing a draft, validating a snapshot, publishing a model version, and running an emulator session are separate domain operations. A successful save must not imply successful validation or publication.

## 6. High-Level System Structure

```mermaid
flowchart TB
    User[User] --> Client[React + TypeScript Client]
    Client --> API[Go Application Boundary]

    subgraph Backend[Go Modular Monolith]
      API --> UseCases[Application Use Cases]
      UseCases --> Authoring[Model Authoring]
      UseCases --> Validation[Validation and Analysis]
      UseCases --> Catalog[Publication and Model Catalog]
      UseCases --> Emulator[Game Sessions]
      UseCases --> Experiments[Experiment Management]
      Authoring --> Core[Shared Mathematical Core]
      Validation --> Core
      Emulator --> Core
      Experiments --> Workers[Bounded Worker Pool]
      Workers --> Core
      Core --> RNG[RNG Abstractions]
      UseCases --> Persistence[Persistence Boundary]
      Persistence --> PostgreSQL[(PostgreSQL)]
      Experiments --> Persistence
    end
```

This diagram shows logical responsibilities, not a required process count. The initial system remains one deployment. The worker pool is bounded so that long-running experiments cannot consume all resources needed by interactive sessions.

## 7. Client Responsibilities

The React and TypeScript client is responsible for user interaction and presentation. Its principal areas are:

1. **Emulator UI:** reels, controls, VC balance, selected model, round results, and history.
2. **Model Builder UI:** editing declarative model definitions, displaying configuration errors, and saving drafts.
3. **Model Catalog:** browsing and selecting published model versions.
4. **Math Lab UI:** creating experiments, monitoring progress, and comparing results.
5. **Analytics Dashboard:** visualizing analytical and empirical metrics with clear method labels.
6. **Reports and Export:** presenting reproducibility metadata and exporting authorized results.

The client does not own model validation, RNG, official outcome selection, payout calculations, or final VC accounting.

## 8. Go Backend — Logical Responsibilities

The following are conceptual areas, not a prescribed Go package structure.

### 8.1. Application boundary

Receives commands and queries, checks request context, invokes application use cases, and maps domain outcomes to transport responses. It must not implement payout rules.

### 8.2. Model authoring

Manages model identities, drafts, draft revisions, cloning, and declarative model definitions.

### 8.3. Validation and analysis

Validates model structure and semantics, executes mathematical checks, and creates immutable validation reports tied to an exact model snapshot and engine build.

### 8.4. Publication and catalog

Creates immutable model versions from validated snapshots, publishes eligible versions, and exposes the published catalog to the emulator. Publication withdrawal may prevent new sessions from selecting a version but must not invalidate historical references.

### 8.5. Game-session domain

Creates sessions pinned to published versions, accepts spin commands, checks stake and session rules, invokes the shared core, applies payouts, and records rounds and outcomes.

### 8.6. Shared mathematical core

Contains the domain-level computations for geometry, symbols, reels, stop-to-grid mapping, win evaluation, features, payout calculation, and the mathematical functions required by analysis.

It must not depend on HTTP, PostgreSQL, React, job scheduling, or deployment infrastructure.

### 8.7. RNG boundary

Provides interchangeable runtime and deterministic randomness implementations through a clear domain-facing contract. Range mapping must avoid modulo bias.

### 8.8. Experiment management and simulation

Creates and tracks experiments, schedules bounded work, supports progress reporting and cancellation, combines partial results, and stores reproducibility metadata and reports.

### 8.9. Persistence boundary

Separates domain operations from PostgreSQL-specific details. Database entities and SQL representations are implementation concerns, not domain concepts.

## 9. Primary Execution Flows

### 9.1. Interactive game round

```mermaid
sequenceDiagram
    participant UI as React Client
    participant App as Go Application
    participant Session as Game Session
    participant Core as Mathematical Core
    participant RNG as Runtime RNG
    participant DB as PostgreSQL

    UI->>App: Spin command + session reference + idempotency key
    App->>Session: Validate command and session state
    Session->>Core: Resolve round using pinned model version
    Core->>RNG: Request unbiased reel stops
    RNG-->>Core: Stop positions
    Core-->>Session: Outcomes, evaluated wins, feature state, payout
    Session->>DB: Atomically persist round and updated session state
    DB-->>Session: Commit confirmation
    Session-->>App: Authoritative result
    App-->>UI: Round result + updated session view
```

Required properties:

- retries must not debit the VC balance or credit a payout twice;
- conflicting spin commands for one session must be serialized or rejected safely;
- the session version pin must be checked on every round;
- round records and balance changes must commit consistently;
- the response must contain the authoritative result needed for presentation.

### 9.2. Model-authoring and publication flow

```mermaid
flowchart TD
    Create[Create or clone model] --> Draft[Edit and save draft]
    Draft --> Snapshot[Freeze exact draft revision for validation]
    Snapshot --> Validate[Structural and mathematical validation]
    Validate -->|Failed| Fix[Review report and edit draft]
    Fix --> Draft
    Validate -->|Passed| Version[Create immutable model version]
    Version --> Publish[Publish version]
    Publish --> Catalog[Available in emulator catalog]
    Catalog --> Session[New session pins exact version]
```

### 9.3. Experiment flow

```mermaid
flowchart TD
    Request[Create experiment request] --> Snapshot[Resolve immutable model snapshot]
    Snapshot --> Plan[Validate parameters and choose method]
    Plan --> Queue[Queue bounded computation]
    Queue --> Execute[Run exact analysis or simulation]
    Execute --> Aggregate[Aggregate metrics and uncertainty]
    Aggregate --> Report[Persist report and reproducibility metadata]
    Report --> UI[Present results in Math Lab]
```

## 10. PostgreSQL as the Primary Store

PostgreSQL is the authoritative persistent store for structured domain data. Conceptually, persistent records include:

- model identities and draft revisions;
- immutable model-version snapshots;
- validation reports and publication records;
- game sessions, rounds, and outcome details;
- experiment definitions, execution status, and result summaries;
- references to larger exported artifacts, if required later.

This list is not a proposed SQL schema. Table boundaries, JSON versus relational representation, indexes, retention, migrations, and transaction design must be decided after the domain model is approved.

The system must distinguish immutable historical facts from mutable operational state. For example, a draft can change; a published model version cannot. A session's current balance changes; its pinned model version does not.

Large simulation result sets may eventually be written to files or object storage, while PostgreSQL retains metadata and durable references. This is an evolution option, not an initial infrastructure requirement.

## 11. Mathematical and Statistical Contracts

### 11.1. RTP

The model must declare its RTP accounting convention. At minimum:

\[
RTP = \frac{\mathbb{E}[\text{total payout attributed to a paid round}]}{\text{paid stake}}
\]

If Free Spins are awarded by a paid round, the expected payout of those free spins is included in the numerator attributed to the triggering paid round; free spins do not add paid stake to the denominator unless a model explicitly defines a paid feature purchase, which is outside the initial product scope.

### 11.2. Metric classification

Math Lab must clearly distinguish:

- **Target metrics:** requested design constraints, such as target RTP;
- **Analytical metrics:** values derived mathematically from the model definition;
- **Empirical metrics:** estimates computed from simulated samples;
- **Uncertainty measures:** intervals or error estimates describing empirical uncertainty.

A report must state the method, sample size, model snapshot, and engine build used to calculate each metric.

### 11.3. Exact analysis and Monte Carlo are different forms of evidence

Exact enumeration or an analytical derivation may establish a theoretical value for a model whose state space and rules permit it. Monte Carlo estimates behavior by sampling and must include statistical uncertainty.

Monte Carlo output must not be presented as a proof of theoretical RTP. Conversely, an analytical RTP result does not by itself describe short-run variance or the probability of long losing streaks.

## 12. Reliability and Consistency

- **Round atomicity:** stake debit, payout credit, round record, and session state must be committed consistently.
- **Idempotency:** retrying the same spin command must not execute a second paid round.
- **Session concurrency:** simultaneous commands must not corrupt session state or reorder round sequence numbers.
- **Experiment durability:** accepted jobs and completed reports must survive application restarts according to the agreed recovery policy.
- **Cancellation:** long-running experiments must support controlled cancellation.
- **Resource bounds:** experiment workers must have explicit concurrency and resource limits.
- **Version pinning:** every historical session and experiment must refer to the exact model version or immutable snapshot used.

## 13. Security and Trust Boundaries

Although SLOT LAB does not process real money, server authority and research integrity matter.

- Clients cannot submit official reel stops, payouts, or balance updates as authoritative results.
- All model definitions are validated as data; arbitrary user scripts are not executed.
- Runtime RNG secrets and internal state are not returned to clients.
- Experiment reports clearly identify theoretical versus simulated results.
- VC is always presented as a non-monetary virtual unit.
- Authentication, authorization, collaboration, and tenant boundaries are not decided by this concept document and must be designed before shared or public access is introduced.

## 14. Non-Functional Direction

### Correctness

Mathematical correctness takes precedence over throughput. Any optimization must preserve the reference results and pass conformance tests.

### Performance

- interactive rounds must not wait behind long-running simulations;
- simulations run asynchronously relative to UI requests;
- progress and terminal status must be available for long-running jobs;
- worker concurrency is bounded by the resources of the single node.

Numerical SLOs and throughput targets require workload measurements and are not invented here.

### Observability

The application should expose structured logs and metrics for interactive round latency, API errors, simulation queue depth, worker duration, CPU and memory consumption, validation failures, persistence failures, and engine/model versions involved in operations.

### Testability

The mathematical core must be testable without HTTP, PostgreSQL, or UI. Application integration tests must independently verify model workflows, session consistency, and experiment persistence.

## 15. Evolution Within the Chosen Architecture

The initial target should include:

- interactive sessions for the approved 3×5 and 3×3 geometries;
- supported Paylines and All Ways modes defined by their mathematical specifications;
- Wild, Scatter, and Free Spins where defined by a model;
- exact analysis where feasible;
- reproducible Monte Carlo experiments;
- Model Builder, draft persistence, validation, immutable versions, and publication;
- emulator selection of published model versions.

Possible later extensions include Cluster Pays, Cascading/Tumbling Reels, additional bonus types, more advanced analytical methods, larger experiment artifacts, and collaboration features. Each new mathematical feature requires a separate model specification before implementation.

If measured compute demand eventually exceeds the capacity of one node, the first candidate for extraction is the simulation worker. The initial modular boundaries should make this possible without requiring it now.

## 16. Deliberately Deferred Decisions

This architecture baseline resolves product-level and major technology choices, but intentionally leaves the following implementation details open:

- exact Go package and repository layout;
- specific Go HTTP framework and API route names;
- ORM/query-builder and database migration tool;
- authentication provider, authorization policy, and multi-user collaboration model;
- exact runtime RNG adapter implementation and low-level integration details (the deterministic experiment RNG is fixed as `PHILOX4X32_10_V1`);
- concrete rational-number implementation, maximum precision/resource limits, and virtual-balance settlement quantization policy;
- PostgreSQL DDL, indexes, partitioning, retention, and backup automation;
- precise worker count, scheduling policy, checkpoint interval, and concurrency budgets;
- frontend component library, chart library, and detailed UI layouts;
- export/import wire formats;
- measured numerical SLOs and reference benchmark hardware;
- deployment packaging and operating-system service manager.

These decisions must be made in the implementation phase and recorded in the Architecture Decision Log. They must conform to the behavioral and domain contracts in this package.

## 17. Principal Risks and Architectural Responses

| Risk | Impact | Architectural response |
|---|---|---|
| Game and simulator implement different rules | Inconsistent results | One shared mathematical core and conformance tests |
| Published model changes after use | Historical results become unverifiable | Immutable model versions and content hashes |
| Rounding changes payouts | Incorrect payout and RTP results | Exact arithmetic and explicit rounding policy |
| Simulations starve interactive gameplay | Poor emulator responsiveness | Bounded workers and workload isolation |
| Retried spin duplicates a round | Incorrect VC balance | Idempotency and atomic round persistence |
| Concurrent session commands conflict | Corrupted ordering or balance | Per-session serialization or equivalent concurrency control |
| Experiment cannot be reproduced | Research results cannot be verified | Snapshot, engine, RNG, seed, and parameter metadata |
| Rare wins distort short simulations | Misleading RTP conclusions | Analytical results, adequate sample sizes, and uncertainty intervals |
| Premature infrastructure complexity | Higher operating cost | Single deployment and no unnecessary brokers |

## 18. Readiness Criteria for Implementation Design

The architecture and domain baseline is considered ready for detailed implementation design when:

- [x] Go is the backend and mathematical-core language.
- [x] React and TypeScript are the presentation layer.
- [x] The deployment begins as a single-node modular monolith with a bounded worker pool.
- [x] PostgreSQL is the primary durable store.
- [x] The server is authoritative for game outcomes and virtual-credit accounting.
- [x] Game execution, exact analysis, and Monte Carlo share one Mathematical Core.
- [x] Math Lab includes a first-class Model Builder, analysis, versioning, and publication.
- [x] Drafts, snapshots, versions, validation reports, and publications are distinct concepts.
- [x] Published model versions are immutable and content-addressable.
- [x] The emulator pins an exact published version per standard session.
- [x] Experiments use immutable model snapshots and explicit method/RNG metadata.
- [x] Runtime secure RNG and deterministic experiment RNG are separate.
- [x] Exact rational payout calculation is the behavioral requirement.
- [x] Game-round idempotency, session concurrency, and ledger transaction boundaries are specified.
- [x] Durable background jobs use a bounded worker pool and PostgreSQL-backed state.
- [x] The current product is virtual-credit-only and excludes real-money features.

The remaining work is implementation-level design: select concrete libraries, schemas, API routes, and operational limits without violating the accepted contracts.

## 19. Recommended Design Sequence

This sequence describes the order of design decisions, not a low-level implementation plan:

1. Domain Model and bounded-context responsibilities.
2. Model Builder workflow and model lifecycle.
3. Mathematical Core contract.
4. Declarative model-definition format.
5. Validation and publication policy.
6. RNG contract and reproducibility policy.
7. Exact arithmetic and VC accounting contract.
8. Game-session and round lifecycle.
9. Experiment lifecycle and worker execution model.
10. PostgreSQL persistence design.
11. API and client interaction contracts.
12. Operational, backup, and recovery design.

## 20. Document Status

This is the SLOT LAB architecture baseline, version 1.3.0. It records the agreed direction, product boundaries, and governing design references; it is not a low-level implementation specification.

Mathematical probabilities, grid geometry, symbol behavior, evaluation rules, and payouts remain governed by the approved mathematical model specifications. If an architecture concept conflicts with an approved mathematical model specification, the mathematical specification takes precedence for probability and payout behavior.
