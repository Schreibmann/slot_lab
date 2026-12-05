---
document_id: SLOT-LAB-DOMAIN-MODEL
document_version: 1.2.0
project: SLOT-LAB
language: en
status: domain-design
normative: true
scope: conceptual-domain-model
real_money_features: false
currency: VC
related_documents:
  - 03_MODEL_BUILDER_FUNCTIONAL_CONTRACT.md
  - ARCHITECTURE_CONCEPT.md
  - MODEL_LIFECYCLE_AND_PUBLISHING.md
  - EXPERIMENT_AND_GAME_SESSION_LIFECYCLES.md
  - 04_MODEL_DEFINITION_CONTRACT.md
  - 05_MATHEMATICAL_CORE_CONTRACT.md
  - 09_GAME_EXECUTION_AND_SESSION_CONTRACT.md
  - 11_PERSISTENCE_AND_CONSISTENCY_CONTRACT.md
---

# SLOT LAB — Domain Model

## 1. Purpose

This document defines the conceptual domain model for SLOT LAB. It identifies the primary domain areas, entities, value objects, relationships, aggregate boundaries, state concepts, and cross-domain invariants.

It is intended to establish a shared domain vocabulary before detailed API, database, Go package, or UI design begins. It does not prescribe SQL tables, Go structs, JSON property names, HTTP endpoints, or specific persistence patterns.

The normative terms **MUST**, **MUST NOT**, **REQUIRED**, **SHOULD**, **SHOULD NOT**, and **MAY** describe domain requirements.

## 2. Domain Summary

SLOT LAB has five major domain areas:

1. **Model Authoring** — creates and edits mathematical model definitions.
2. **Validation and Publication** — validates exact snapshots and makes immutable versions available to the emulator.
3. **Game Emulation** — runs virtual game sessions using pinned published versions.
4. **Experiments and Analysis** — computes theoretical metrics and executes reproducible simulations.
5. **Shared Mathematical Kernel** — defines the common semantics for reels, symbols, evaluation, features, and payouts.

These are logical domain boundaries within a modular monolith. They are not a requirement to create separate services or deployments.

## 3. Terminology and Geometry Convention

### 3.1. Geometry notation

A geometry is always represented as:

`reel_count × visible_row_count`

Therefore:

- `3×5` means 3 reels (columns) and 5 visible rows;
- `3×3` means 3 reels (columns) and 3 visible rows.

The first number MUST always mean the number of reels. The second number MUST always mean the number of visible rows. Bare labels such as `3x5` MUST NOT be interpreted differently by different parts of the product.

The earlier five-reel/three-row prototype is a different geometry (`5×3`). It MUST NOT be silently treated as the current `3×5` model family. Any continued support for `5×3` requires an explicit geometry definition and compatibility decision.

### 3.2. Core terms

| Term | Definition |
|---|---|
| Math Model | A named logical model identity that groups drafts and immutable versions. |
| Model Definition | A declarative set of probability-affecting and game-rule parameters. |
| Model Draft | A mutable working copy of a model definition. |
| Draft Revision | A numbered revision of a draft, changed whenever its definition changes. |
| Model Snapshot | An immutable canonical representation of one exact draft revision. |
| Validation Report | An immutable report describing checks performed against one snapshot. |
| Model Version | An immutable, versioned model snapshot eligible for publication if validation requirements are met. |
| Publication | A record that makes one model version available in a defined emulator catalog. |
| Game Session | A virtual play session pinned to one exact model version or, in preview mode only, one immutable draft snapshot. |
| Game Round | One paid round and all bonus activity attributable to that paid round. |
| Spin Outcome | The resolved result of one physical spin within a round. |
| Experiment | A reproducible analytical or simulation job using one or more immutable model snapshots. |
| Engine Build | The identified version of the mathematical rules implementation used to produce a result. |
| VC | A non-monetary virtual credit used for simulated stakes, balances, and payouts. |

## 4. Domain Map and Responsibilities

### 4.1. Model Authoring

Owns:

- logical Math Model identity;
- model metadata;
- mutable drafts and draft revisions;
- declarative model definitions;
- cloning from templates, drafts, or immutable versions.

It does not publish directly and does not execute game rounds.

### 4.2. Validation and Analysis

Owns:

- structural and semantic validation;
- compatibility checks against a supported mathematical engine;
- analytical evaluation where feasible;
- immutable validation reports;
- explicit warnings about unsupported, approximate, or statistically underpowered analysis.

Validation is always performed against a frozen snapshot, not against a moving draft.

### 4.3. Publication and Catalog

Owns:

- creation of immutable Model Versions from validated snapshots;
- publication and withdrawal records;
- eligibility rules for emulator catalog entries;
- compatibility between a model version and the mathematical engine.

It does not modify model mathematics after version creation.

### 4.4. Game Emulation

Owns:

- Game Sessions;
- virtual balance and stake accounting;
- Game Rounds and Spin Outcomes;
- session state and bonus continuation state;
- selection and pinning of a specific Model Version.

It does not allow the client to provide authoritative outcomes or payouts.

### 4.5. Experiments and Analysis

Owns:

- experiment definitions and parameter snapshots;
- experiment lifecycle and cancellation;
- RNG seed and algorithm metadata for deterministic runs;
- result aggregation and statistical reports;
- references to input model snapshots and engine builds.

An experiment result is immutable once completed. Re-running an experiment creates a new experiment record.

### 4.6. Shared Mathematical Kernel

Defines the mathematical meaning of:

- geometry and grid indexing;
- symbols and symbol properties;
- reel strips and stop positions;
- stop-to-grid mapping;
- win evaluation modes;
- Wild, Scatter, Free Spins, multipliers, and other declared features;
- stake allocation, payout calculation, and round-level accounting semantics.

The kernel is shared by interactive gameplay, mathematical analysis, and simulation. The same model definition MUST have the same mathematical meaning in all three contexts.

## 5. Entity and Value-Object Catalog

### 5.1. MathModel

**Kind:** Entity / logical aggregate root.

**Purpose:** Represents the long-lived identity of a mathematical model independently of its drafts and versions.

Conceptual attributes:

- stable model identifier;
- display name;
- description;
- tags or category;
- creation metadata;
- current lifecycle metadata;
- references to its drafts and immutable versions.

Rules:

- A MathModel identity MUST remain stable when a new version is created.
- A MathModel MUST NOT be treated as the executable definition itself; execution always uses a specific immutable Model Version or an explicit preview snapshot.
- Renaming or changing descriptive metadata MUST NOT silently change the mathematics of an existing version.

### 5.2. ModelDraft

**Kind:** Mutable entity / aggregate root.

**Purpose:** Represents editable work in Model Builder.

Conceptual attributes:

- draft identifier;
- parent MathModel identifier;
- draft name or branch label;
- current draft revision;
- current Model Definition;
- source reference, if created from a template, another draft, or a Model Version;
- created/updated metadata;
- draft lifecycle state.

Rules:

- A draft is mutable and is not directly equivalent to a published model version.
- Every probability-affecting edit MUST increment the draft revision.
- A saved draft MUST be recoverable independently of an emulator session.
- Cloning a model version MUST create a new draft; it MUST NOT modify the source version.
- A draft may be analyzed or used in an explicitly labelled preview through an immutable snapshot of a specific revision.

### 5.3. ModelDefinition

**Kind:** Value object / declarative configuration aggregate.

**Purpose:** Contains all rules and parameters that define the probability space and game behavior.

Conceptual components:

- `GeometryDefinition`;
- `SymbolSet` and `SymbolDefinition` values;
- reel construction and stop-selection definition;
- `ReelStrip` values or an explicitly supported alternative probability mapping;
- `EvaluationDefinition`;
- `PaytableDefinition`;
- `StakePolicy`;
- `FeatureDefinition` values for Wild, Scatter, Free Spins, multipliers, and other supported features;
- target metrics and calibration constraints, clearly distinguished from achieved metrics;
- model-definition schema version;
- compatibility requirements.

Rules:

- The definition MUST be declarative and validated; it MUST NOT contain arbitrary executable scripts.
- Every probability-affecting and payout-affecting rule MUST be explicit.
- The definition MUST identify how probabilities are represented, such as fixed circular reel strips or a documented weighted-selection mechanism.
- A model MUST NOT use player balance, previous outcomes, session duration, or interaction behavior to alter probabilities or payouts.

### 5.4. GeometryDefinition

**Kind:** Value object.

Conceptual attributes:

- reel count;
- visible row count;
- grid indexing convention;
- optional display label.

Rules:

- The canonical representation MUST use named `reel_count` and `visible_row_count` concepts, not an ambiguous two-number string.
- The supported geometries in the current model family are `3×5` and `3×3`, using the convention in Section 3.1.
- A geometry is part of model identity and probability definition; changing it requires a new model version.

### 5.5. SymbolDefinition

**Kind:** Value object.

Conceptual attributes:

- stable symbol identifier;
- display name or presentation key;
- semantic type, such as regular, Wild, Scatter, or special;
- allowed evaluation behavior;
- optional feature-specific properties.

Presentation assets are not probability rules. The model may refer to a presentation key, but the client owns the visual rendering.

### 5.6. ReelDefinition and ReelStrip

**Kind:** Value objects.

A Reel Definition describes the probability source and the visible-window rule for a reel. A Reel Strip is an ordered circular sequence of symbol positions when the model uses physical or virtual strips.

Rules:

- The definition MUST describe whether reel stops are uniformly selected from a finite strip or selected by another explicitly supported probability rule.
- Stop selection and visible-window adjacency MUST be unambiguous.
- Any design-time strip generation must resolve to an immutable exact strip before a Model Version is published.
- Runtime code MUST NOT rebuild or reshuffle a published strip during gameplay.

### 5.7. EvaluationDefinition

**Kind:** Value object.

Defines how a grid is evaluated, for example:

- fixed Paylines;
- All Ways;
- Cluster Pays;
- another explicitly specified and validated evaluation mode.

The selected mode, direction rules, Wild substitution rules, overlap rules, and combination-counting semantics MUST be explicit. A model MUST NOT ambiguously mix multiple active evaluation modes unless a formal specification defines their interaction and stake allocation.

### 5.8. PaytableDefinition

**Kind:** Value object.

Defines payout mappings and relevant rounding rules for the selected evaluation mode.

Rules:

- Payouts MUST be expressed relative to a declared stake basis.
- The stake basis MUST be unambiguous for Paylines, All Ways, and other evaluation modes.
- The exact amount representation and rounding policy MUST be explicit.
- Payouts MUST NOT be silently changed during a session.

### 5.9. StakePolicy and VirtualAmount

**Kind:** Value objects.

`StakePolicy` defines how a session stake is interpreted and allocated. `VirtualAmount` represents a VC amount using an exact domain representation.

Rules:

- All balances, stakes, and payouts use VC.
- VC MUST NOT be purchasable, transferable, redeemable, or withdrawable.
- Fractional allocation, such as dividing a total stake across ways or paylines, MUST be represented exactly until the declared rounding boundary.
- The domain MUST NOT rely on implicit binary floating-point arithmetic for authoritative payouts or balances.

### 5.10. FeatureDefinition and BonusState

**Kind:** FeatureDefinition is a value object; BonusState is session/round state.

A Feature Definition describes a supported rule such as Wild substitution, Scatter triggers, Free Spins awards, multipliers, or a bonus sequence.

BonusState records the current runtime continuation state generated by those rules, such as remaining free spins or an active multiplier.

Rules:

- A feature must be fully defined by the Model Definition.
- BonusState is not a separate probability model and MUST NOT mutate the underlying Model Version.
- Free Spins and other no-additional-stake features MUST use the stake-attribution rules defined by the model.

### 5.11. ValidationReport

**Kind:** Immutable entity / report artifact.

Conceptual attributes:

- report identifier;
- model/draft identifier;
- exact draft revision;
- canonical snapshot hash;
- model schema version;
- mathematical-engine build;
- validation rule-set version;
- status;
- errors, warnings, and check results;
- analytical metrics, if computed;
- creation timestamp.

Rules:

- A report MUST apply to exactly one immutable snapshot.
- Editing the draft after validation makes that report ineligible for publishing the changed draft.
- Reports MUST distinguish structural validity, mathematical validity, engine compatibility, and optional statistical evidence.
- A simulation estimate alone MUST NOT be treated as proof of exact mathematical validity.

### 5.12. ModelVersion

**Kind:** Immutable entity.

**Purpose:** Represents a frozen, versioned model definition that can be published and used by the emulator.

Conceptual attributes:

- stable version identifier;
- parent MathModel identifier;
- semantic or sequential version label;
- immutable Model Definition snapshot;
- canonical content hash;
- originating draft revision;
- validation report reference;
- required model-schema and engine compatibility information;
- creation metadata.

Rules:

- A Model Version MUST be immutable after creation.
- Any probability-affecting or payout-affecting change MUST create a new version.
- A Model Version MUST identify the exact validation report and snapshot from which it was created.
- Historical versions MUST remain addressable even if they are no longer selectable for new sessions.

### 5.13. Publication

**Kind:** Immutable event/record with a current availability projection.

**Purpose:** Makes a validated Model Version available in a defined emulator catalog.

Conceptual attributes:

- publication identifier;
- Model Version reference;
- catalog or release channel;
- publisher metadata;
- publication timestamp;
- optional withdrawal timestamp and reason.

Rules:

- Publication MUST reference an immutable Model Version.
- Publishing MUST require a passing validation report matching the exact snapshot hash and supported engine compatibility.
- Withdrawing a version prevents new ordinary sessions from selecting it but MUST NOT invalidate existing sessions or historical experiments.
- Republishing or changing catalog availability MUST be represented as an explicit event, not an edit to the Model Version.

### 5.14. ModelTemplate

**Kind:** Immutable reusable definition or template reference.

A template is a starting point for creating a new draft. It does not represent a published playable version unless it independently satisfies the normal validation and publication process.

### 5.15. GameSession

**Kind:** Mutable entity / aggregate root.

**Purpose:** Represents one virtual emulator session.

Conceptual attributes:

- session identifier;
- session mode (`STANDARD` or `PREVIEW`);
- pinned Model Version reference or immutable preview snapshot reference;
- engine compatibility/build reference;
- current virtual balance;
- session configuration and stake settings;
- Demo Session Policy identifier/version used to issue the initial VC allowance;
- current BonusState, if applicable;
- monotonically increasing round sequence;
- session status;
- creation and update metadata.

Rules:

- A standard session MUST pin one published Model Version.
- A preview session MAY pin an immutable draft snapshot and MUST be visibly marked as experimental.
- The pinned model definition MUST NOT change during the session.
- Switching to another model version requires a new session or an explicitly designed session transition that preserves complete historical attribution. Silent replacement is forbidden.
- Only the server may update official balance and session state.

### 5.16. GameRound

**Kind:** Entity within the GameSession aggregate.

**Purpose:** Represents one paid round and all bonus activity attributed to that paid stake.

Conceptual attributes:

- round identifier and sequence number;
- paid stake;
- one paid Spin Outcome;
- zero or more bonus Spin Outcomes;
- accumulated payout;
- bonus continuation state;
- round status;
- start and settlement metadata.

Rules:

- A Game Round MUST have exactly one initiating paid stake.
- Free Spins and other no-additional-stake outcomes belong to the triggering paid round unless a model specification explicitly defines a different accounting rule.
- The payout attribution and RTP accounting must follow the selected Model Version.
- A settled round is immutable.

### 5.17. SpinOutcome

**Kind:** Immutable result record within a GameRound.

Conceptual attributes:

- spin sequence within the round;
- stop positions or equivalent outcome evidence;
- resolved visible grid;
- evaluated winning combinations;
- triggered features;
- payout for this spin;
- resulting bonus-state transition;
- RNG evidence reference, where applicable.

Rules:

- A Spin Outcome MUST be reproducible from its pinned model definition and stored outcome evidence.
- Runtime RNG secrets MUST NOT be exposed in the outcome record returned to the client.
- A Spin Outcome MUST NOT be altered after its parent round is settled.

### 5.18. Experiment

**Kind:** Mutable aggregate root while running; immutable terminal report after completion.

**Purpose:** Represents a mathematical-analysis or simulation request.

Conceptual attributes:

- experiment identifier;
- experiment type;
- one or more immutable model snapshot references;
- engine build and model-schema versions;
- analysis method;
- RNG algorithm/version and seed or stream identities, when relevant;
- parameters and sample size;
- execution status and progress;
- cancellation metadata;
- result summary and artifact references;
- reproducibility metadata.

Supported conceptual types include:

- exact or exhaustive analysis;
- analytical approximation with a declared method;
- Monte Carlo simulation;
- model/version comparison;
- sensitivity analysis, if introduced by a separate specification.

Rules:

- An experiment MUST use immutable input snapshots, never a live mutable draft reference.
- Editing a draft after experiment creation MUST NOT change the experiment inputs.
- Re-running the same parameters creates a new experiment record.
- A completed report MUST be immutable.
- Empirical estimates MUST include sample-size and uncertainty information where applicable.
- The reported method MUST distinguish exact, analytical approximation, and sampled results.

### 5.19. ExperimentReport

**Kind:** Immutable result artifact.

Contains the final metrics, method labels, confidence or uncertainty estimates, sample counts, warnings, and reproducibility references produced by an Experiment.

It may reference larger detail artifacts without embedding every simulated spin in the primary report.

### 5.20. ModelSnapshot

**Kind:** Immutable value object / content-addressed artifact.

**Purpose:** Represents the canonical immutable content of one exact Model Draft revision. A snapshot is the boundary used by validation, analysis, simulation, version creation, and preview sessions.

Conceptual attributes:

- snapshot identifier;
- source draft identifier and revision;
- canonical Model Definition;
- model-definition schema version;
- canonicalization version;
- mathematical content hash;
- creation metadata.

Rules:

- A snapshot MUST never change after creation.
- Validation and experiments MUST reference a snapshot, not a mutable draft.
- The content hash MUST cover all probability-affecting and payout-affecting fields.
- Any canonicalization or schema change must be versioned.
- A stale snapshot remains valid historical input but cannot authorize publication of a later draft revision.

### 5.21. ModelExecutionPlan

A `ModelExecutionPlan` is an immutable derived artifact produced by compiling one validated `ModelSnapshot` for a specific Mathematical Engine build.

It may contain precomputed reel/symbol indexes, compiled paylines or All Ways metadata, normalized payout lookup tables, exact integer arithmetic coefficients, feature transition tables, and analytical helper structures.

It MUST be bound to:

- the exact Model Snapshot hash;
- the Model Definition schema version;
- the Mathematical Engine build/capability version;
- the execution-plan compiler version.

A ModelExecutionPlan is not user-editable, is not a Model Version, and does not change mathematical identity. It may be rebuilt for a compatible engine build, but all consumers must use plan semantics that are proven equivalent to the reference Mathematical Core. A plan compiled for a different snapshot hash MUST NOT be used.

The system may persist or cache the plan. If it is lost, it may be rebuilt from the immutable snapshot and a compatible engine build.

### 5.22. EngineBuild

**Kind:** Immutable software identity/value reference.

Identifies the mathematical engine implementation that validated, analyzed, or executed a model. It must be possible to distinguish model-definition versioning from engine implementation versioning.

A model version can remain unchanged while a newer engine build executes it, provided compatibility is declared and the semantics remain conformant. Reports and sessions must record the actual engine build used.

### 5.23. VirtualLedgerEntry

**Kind:** Immutable accounting record within the virtual session/accounting boundary.

**Purpose:** Records every authoritative virtual-credit balance movement. The ledger is the accounting history; a stored current balance is a projection/cache that must reconcile to it.

Initial entry types:

- `SESSION_INITIAL_VC_GRANT` — system-issued non-monetary demo allowance created atomically with a new session;
- `PAID_ROUND_STAKE_DEBIT`;
- `PAID_ROUND_PAYOUT_CREDIT`;
- `VOIDED_ROUND_STAKE_REVERSAL`, allowed only under the round-void policy.

Conceptual attributes:

- ledger-entry identifier;
- session/account identifier;
- associated Game Round identifier (nullable for session-level entries such as the initial grant);
- entry type and direction;
- exact VC amount;
- exact resulting balance or balance reference;
- idempotency/command reference;
- creation timestamp and engine/model provenance where applicable.

Rules:

- Ledger entries are append-only and MUST NOT be edited or deleted to correct a balance.
- A session and its single initial VC grant are created atomically; the grant is a non-monetary demo allowance, not a deposit, purchase, or payment.
- The initial grant amount is determined by a platform-managed, versioned Demo Session Policy; clients cannot choose or increase it. A session receives one grant only, and VC cannot move between sessions.
- A paid-round stake debit and its round creation are atomic.
- A payout credit is posted exactly once when the paid round settles.
- A reversal is a separate compensating entry with a reason; it is not deletion of the original debit.
- Deposit, purchase, transfer, cash-out, redemption, and money-conversion entry types are outside the current product boundary. The initial grant MUST NOT be represented as any of these operations.

`SessionBalanceProjection` is a derived/read-optimized value, not an independent source of truth. It must reconcile to the exact ledger sum.

### 5.24. DemoSessionPolicy

**Kind:** Immutable, platform-managed policy version.

**Purpose:** Defines the non-monetary virtual-credit allowance issued when a new emulator session is created.

Conceptual attributes:

- policy identifier and immutable version;
- initial VC grant amount using the exact domain amount representation;
- effective-from metadata;
- policy status and audit metadata.

Rules:

- The client MUST NOT choose, override, or increase the grant amount.
- A Game Session records the exact Demo Session Policy identifier/version used at creation.
- Exactly one `SESSION_INITIAL_VC_GRANT` entry is permitted per session.
- A policy change affects only sessions created under the new policy version; it MUST NOT rewrite existing ledger entries or balances.
- The grant is a simulation allowance with no monetary value and MUST NOT be modelled as a deposit, purchase, or payment.
- VC balances are isolated per session; cross-session transfers are not supported.

## 6. Conceptual Relationships

```mermaid
erDiagram
    MATH_MODEL ||--o{ MODEL_DRAFT : has
    MATH_MODEL ||--o{ MODEL_VERSION : groups
    MODEL_DRAFT ||--o{ MODEL_SNAPSHOT : snapshots
    MODEL_SNAPSHOT ||--o{ MODEL_EXECUTION_PLAN : compiled_as
    MODEL_SNAPSHOT ||--o{ VALIDATION_REPORT : validated_as
    MODEL_SNAPSHOT ||--o| MODEL_VERSION : frozen_as
    MODEL_SNAPSHOT ||--o{ EXPERIMENT : analyzed_by
    MODEL_SNAPSHOT ||--o{ GAME_SESSION : preview_pinned_by
    MODEL_DRAFT ||--o{ EXPERIMENT : source_of_snapshot
    MODEL_VERSION ||--o{ PUBLICATION : published_through
    MODEL_VERSION ||--o{ GAME_SESSION : pinned_by
    MODEL_VERSION ||--o{ EXPERIMENT : analyzed_by
    DEMO_SESSION_POLICY ||--o{ GAME_SESSION : initializes
    GAME_SESSION ||--o{ GAME_ROUND : contains
    GAME_SESSION ||--o{ VIRTUAL_LEDGER_ENTRY : records
    GAME_ROUND ||--o{ VIRTUAL_LEDGER_ENTRY : accounts_for
    GAME_ROUND ||--|{ SPIN_OUTCOME : resolves
    EXPERIMENT ||--o| EXPERIMENT_REPORT : produces
    MODEL_VERSION }o--|| ENGINE_BUILD : requires_compatibility
    MODEL_EXECUTION_PLAN }o--|| ENGINE_BUILD : compiled_for
    VALIDATION_REPORT }o--|| ENGINE_BUILD : executed_by
```

The diagram is conceptual. It does not prescribe relational cardinalities for every implementation detail. In particular, experiments may reference multiple snapshots for comparison, and preview sessions may reference a draft snapshot rather than a published Model Version.

## 7. Aggregate Boundaries and Consistency Ownership

The following aggregate boundaries are recommended at the domain level:

| Aggregate root | Owns or protects | Key consistency responsibility |
|---|---|---|
| MathModel | Logical model identity and metadata | Stable identity across drafts and versions |
| ModelDraft | Current editable definition and revision | Every meaningful edit advances revision |
| ModelVersion | Immutable model snapshot | Content and hash never change |
| Publication | Catalog availability of a Model Version | Only eligible versions become selectable |
| GameSession | Balance projection, status, current bonus state, round sequence | No double debit/credit and no conflicting round order |
| Experiment | Input snapshots, parameters, execution lifecycle | Result always refers to exact inputs and method |

ValidationReport, SpinOutcome, GameRound, VirtualLedgerEntry, and ExperimentReport are immutable records owned by or associated with these aggregate lifecycles.

The exact persistence transaction boundaries remain a later design decision. Domain consistency rules must be preserved regardless of the database mapping.

## 8. Cross-Domain Invariants

### 8.1. Model and version invariants

1. A model identity is distinct from any one model definition or version.
2. A draft is mutable; a Model Version is immutable.
3. Every validation report references one exact snapshot hash and draft revision.
4. Any change to a validated draft invalidates that validation result for publication of the changed revision.
5. A Model Version can be created or published only from an exact, eligible snapshot.
6. The emulator's ordinary catalog exposes only published and compatible versions.
7. Existing sessions and experiments retain their original version/snapshot references even after withdrawal or publication of a newer version.
8. Target metrics are not represented as achieved metrics without a corresponding analysis result.

### 8.2. Probability and outcome invariants

1. A model fully defines all probability-affecting and payout-affecting behavior.
2. A player's balance, previous wins/losses, session age, or UI behavior MUST NOT adapt probabilities.
3. Runtime outcomes are selected by the server.
4. The same model semantics are used in interactive gameplay, analysis, and simulation.
5. Every result identifies the model snapshot and engine build used.
6. Geometry labels are unambiguous and follow `reel_count × visible_row_count`.

### 8.3. Session and accounting invariants

1. A standard Game Session pins one published Model Version.
2. A Game Round has one paid stake and a well-defined set of attributable outcomes.
3. Free Spins do not silently create additional paid stake.
4. Payout calculation and balance updates use exact domain arithmetic and an explicit rounding policy.
5. A settled Game Round and its Spin Outcomes are immutable.
6. Every session has exactly one initial VC grant entry; every stake debit and payout credit has one immutable ledger entry.
7. Cached session balance must reconcile to the exact ledger sum.
8. Repeated delivery of the same command must not cause duplicate state transitions.
9. The initial grant amount and policy version are server-controlled and immutable for the session.

### 8.4. Experiment invariants

1. An experiment uses immutable model snapshots.
2. The experiment records engine build and method metadata.
3. A deterministic simulation records RNG algorithm/version and seed or stream identity.
4. Sampled metrics are not mislabelled as exact mathematical results.
5. A completed report is immutable and reproducible to the extent guaranteed by its recorded inputs and algorithms.

## 9. Explicit State Concepts

The state names below are conceptual and may be refined in detailed design. Their meanings must remain equivalent.

### 9.1. ModelDraft lifecycle

- `ACTIVE` — editable and available for validation or snapshotting.
- `ARCHIVED` — retained for history but not editable through normal workflows.

A draft revision is a monotonically increasing revision identifier or number. It is not a separate lifecycle state.

### 9.2. ValidationReport status

- `PASSED` — all required blocking checks passed.
- `PASSED_WITH_WARNINGS` — all blocking checks passed, but one or more warnings remain.
- `FAILED` — one or more blocking checks failed.

A validation report is immutable after completion. Warnings must be explicit and must not be confused with failed blocking checks.

### 9.3. Publication availability

- `PUBLISHED` — the version is eligible for selection in the relevant catalog, subject to compatibility.
- `WITHDRAWN` — the version is no longer available for new ordinary sessions.

Withdrawal does not delete the version or invalidate existing references.

### 9.4. GameSession status

- `ACTIVE` — accepts valid game commands.
- `PAUSED` — retains state but does not accept spin commands.
- `CLOSED` — terminal for further gameplay; history remains available.

### 9.5. GameRound status

- `ACCEPTED` — the paid command and stake have been accepted.
- `RESOLVING` — the round's paid and bonus outcomes are being evaluated.
- `SETTLED` — all outcomes attributed to the round have been resolved and accounting is final.
- `VOIDED` — the round was voided before any official Spin Outcome was committed, and the stake was reversed through a compensating ledger entry.
- `FAILED` — resolution failed and requires an explicit recovery action; this state must not silently lose or duplicate stake.

The system may keep `RESOLVING` internal if resolution is synchronous. The semantic distinction must still be preserved for recovery and idempotency.

### 9.6. Experiment status

- `QUEUED` — accepted and waiting for execution.
- `RUNNING` — work is executing.
- `CANCEL_REQUESTED` — cancellation has been requested and is being applied safely.
- `COMPLETED` — all required work and report aggregation completed.
- `CANCELLED` — execution stopped by an accepted cancellation request.
- `FAILED` — execution failed and a failure report is available.

## 10. Domain Events and Important Facts

The following events or equivalent durable facts should be recognizable in the domain, regardless of the eventual event-persistence design:

- `ModelCreated`
- `ModelDraftSaved`
- `ModelDraftRevisionChanged`
- `ModelSnapshotCreated`
- `ModelValidationCompleted`
- `ModelVersionCreated`
- `ModelVersionPublished`
- `ModelVersionWithdrawn`
- `GameSessionCreated`
- `VirtualLedgerEntryPosted` (including `SESSION_INITIAL_VC_GRANT`)
- `GameRoundAccepted`
- `GameRoundSettled`
- `GameSessionPaused`
- `GameSessionClosed`
- `ExperimentCreated`
- `ExperimentStarted`
- `ExperimentCancellationRequested`
- `ExperimentCompleted`
- `ExperimentFailed`

These names describe domain facts, not a commitment to event sourcing or a message broker.

## 11. Identity, Ownership, and Collaboration

The current product decisions do not specify authentication, multi-user access, team collaboration, or public sharing. Therefore:

- a creator/actor reference MAY be recorded as metadata;
- the domain MUST NOT assume a specific identity provider;
- ownership and authorization policies remain undecided;
- model identifiers and version identifiers must be globally unambiguous within the application;
- public/private sharing and collaborative editing require a separate access-control design.

## 12. Explicitly Deferred Domain Decisions

The following details are deliberately not fixed by this conceptual model:

- exact primitive types and serialization property names;
- exact draft collaboration and conflict-resolution strategy;
- semantic versioning versus sequential version numbering;
- whether a model may have multiple concurrent drafts;
- detailed symbol and feature schema;
- exact rational/fixed-point amount representation;
- precise publication channels and release policies;
- detailed user, owner, and permission entities;
- event sourcing versus conventional state persistence;
- exact storage and retention model for full spin-by-spin experiment output.

These decisions should be made only when they materially affect domain correctness or the next implementation design step.

## 13. Acceptance Criteria for This Domain Model

The domain model is considered accepted when stakeholders agree that:

- [ ] Math Model identity, mutable Model Draft, immutable Model Version, and Publication are distinct concepts.
- [ ] Model Builder creates and edits drafts rather than modifying published versions.
- [ ] Validation reports are tied to exact immutable snapshots.
- [ ] Only eligible published versions appear in the ordinary emulator catalog.
- [ ] The emulator pins a version for each standard session.
- [ ] Preview execution is explicitly distinguished from ordinary emulator play.
- [ ] Experiments always capture immutable model inputs.
- [ ] Game sessions, rounds, and individual spin outcomes have distinct meanings.
- [ ] Free Spins and other bonus activity have explicit round-level payout attribution.
- [ ] The shared mathematical kernel has one semantic contract across gameplay, analysis, and simulation.
- [ ] Model geometry uses the unambiguous `reel_count × visible_row_count` convention.
- [ ] VC is a virtual-only unit and no real-money domain is implied.
- [ ] Deferred decisions are not accidentally treated as implementation requirements.
