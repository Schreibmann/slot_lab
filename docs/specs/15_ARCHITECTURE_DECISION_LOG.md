---
document_id: SLOT-LAB-ARCHITECTURE-DECISION-LOG
document_version: 1.3.0
project: SLOT-LAB
language: en
status: accepted-baseline
normative: true
scope: architecture-decisions
---

# Architecture Decision Log

## 1. Purpose

This document records accepted architecture decisions and their rationale. It is the decision register for the current design baseline. A decision may be changed only through an explicit superseding entry that explains migration and compatibility impact.

## ADR-001 — Go for backend and mathematical core

**Status:** Accepted

**Decision:** Implement the backend application and authoritative mathematical core in Go.

**Rationale:** Go offers strong performance for CPU-bound workloads, mature concurrency primitives, straightforward deployment, and a suitable balance of implementation complexity and operational simplicity.

**Consequences:** Mathematical rules, exact arithmetic, RNG adapters, and simulation workers are server-side Go responsibilities. Go version and dependencies remain implementation-phase decisions.

## ADR-002 — React and TypeScript for the client

**Status:** Accepted

**Decision:** Use React + TypeScript for the browser client.

**Rationale:** The client needs a rich model editor, game presentation, charts, and job/session interaction. TypeScript provides a suitable UI development environment while keeping all authoritative calculations on the server.

**Consequences:** Client code is presentation and workflow orchestration only. It must not duplicate payout or probability logic.

## ADR-003 — Modular monolith

**Status:** Accepted

**Decision:** Start with one Go application organized into explicit domain/application modules.

**Rationale:** The project is initially a single product deployment. Distributed services would add operational complexity without a demonstrated scaling need.

**Consequences:** Module boundaries and dependency direction must be enforced in code and tests. Extraction into services remains possible later.

## ADR-004 — Single-node/single-deployment baseline

**Status:** Accepted

**Decision:** Deploy one application instance on one node initially, including a bounded worker pool. PostgreSQL is the persistent datastore.

**Rationale:** This matches the current product scope and keeps operations simple while supporting background simulation.

**Consequences:** Resource quotas, worker isolation, restart recovery, and durable jobs are required. Distributed orchestration is not baseline scope.

## ADR-005 — PostgreSQL as primary datastore

**Status:** Accepted

**Decision:** Use PostgreSQL as the source of truth for model definitions, versions, sessions, ledger entries, experiments, jobs, and reports.

**Rationale:** The system needs transactional consistency, immutable records, relational references, and structured model definitions.

**Consequences:** No separate cache, queue, or message broker is required initially. Exact numeric storage must avoid binary floating point.

## ADR-006 — Server-authoritative game execution

**Status:** Accepted

**Decision:** The server selects official outcomes, evaluates wins, calculates payouts, and updates virtual balances.

**Rationale:** The emulator must have one authoritative result and must not trust a modifiable browser client.

**Consequences:** The client receives outcomes and animates them. Client RNG and client payout calculation are non-authoritative.

## ADR-007 — One shared Mathematical Core

**Status:** Accepted

**Decision:** Interactive game execution, exact analysis, and Monte Carlo simulation use the same domain rules and evaluator implementation.

**Rationale:** Independent implementations can drift and produce contradictory results.

**Consequences:** Simulation optimizations require parity tests against the reference evaluator. The core is independent of transport, persistence, and UI.

## ADR-008 — Math Lab includes Model Builder and publication

**Status:** Accepted

**Decision:** Math Lab includes creation, editing, validation, analysis, versioning, publication, and catalog availability of user-created models.

**Rationale:** Users must be able to create and save mathematical models and use the exact validated version in the emulator.

**Consequences:** Draft, snapshot, version, validation report, and publication are distinct domain concepts.

## ADR-009 — Declarative model definitions only

**Status:** Accepted

**Decision:** Model definitions are validated declarative data, not arbitrary executable user code.

**Rationale:** This supports deterministic execution, security, compatibility, mathematical inspection, and safe persistence.

**Consequences:** New mechanics require engine capabilities and formal schema/rule support. Arbitrary scripts and plugins are out of scope.

## ADR-010 — Immutable model versions

**Status:** Accepted

**Decision:** Published model versions are immutable and content-addressable.

**Rationale:** Sessions and reports must remain reproducible and must not change when a draft is edited.

**Consequences:** Mathematical changes create new versions. Sessions and experiments pin exact snapshots.

## ADR-011 — Dual RNG policy

**Status:** Accepted

**Decision:** Runtime gameplay uses an OS-backed cryptographically secure RNG; experiments use a versioned deterministic RNG.

**Rationale:** Runtime unpredictability and reproducible research are different requirements.

**Consequences:** RNG is injected as a dependency. Seeds are recorded for experiments but runtime entropy state is not exposed.

## ADR-012 — Exact payout arithmetic

**Status:** Accepted

**Decision:** Payout-critical amounts and probability calculations use exact integer/rational representations; binary floating point is excluded from payout-critical paths.

**Rationale:** All Ways can create fractional path stakes, and floating-point rounding must not alter awards or ledger entries.

**Consequences:** Formatting and any account quantization are explicit separate policies. Analytical metrics retain exact values as long as feasible.

## ADR-013 — Virtual credits only

**Status:** Accepted

**Decision:** The product supports virtual credits (`VC`) only. It has no purchases, deposits, cash-out, transfer, or money conversion.

**Rationale:** SLOT LAB is an emulator and mathematical research tool.

**Consequences:** No payment integrations, real-money ledger operations, or casino connectivity are part of the current design.

## ADR-014 — Geometry notation

**Status:** Accepted

**Decision:** Geometry is written `reel_count × visible_row_count`.

**Rationale:** This removes ambiguity between reels and rows.

**Consequences:** `3×5` means three reels and five rows. `3×3` means three reels and three rows. The earlier `5×3` prototype is a different geometry.

## ADR-015 — Durable jobs without a broker initially

**Status:** Accepted

**Decision:** Use PostgreSQL-backed durable job state and a bounded in-process worker pool for the first single-node deployment.

**Rationale:** This satisfies the initial simulation workload without introducing another infrastructure dependency.

**Consequences:** Job claiming, leases, cancellation, restart recovery, and resource limits must be implemented. A broker may be reconsidered only when operational evidence justifies it.

## ADR-016 — No adaptive odds

**Status:** Accepted

**Decision:** Model probabilities and payouts are immutable during a model version's lifetime and do not depend on player/session history.

**Rationale:** SLOT LAB is designed for transparent mathematical experimentation.

**Consequences:** Dynamic balancing, loss recovery, player-specific odds, and outcome manipulation are excluded.

## 2. Superseding a decision

To supersede an ADR, add a new numbered entry containing:

- the decision being superseded;
- new decision and status;
- rationale and evidence;
- affected specifications and domain invariants;
- data/model migration requirements;
- backward compatibility and rollout plan.

A technology preference expressed in an implementation discussion does not supersede an accepted decision until it is recorded here and the affected documents are updated.


## ADR-017 — Philox4x32-10 for deterministic simulation

**Status:** Accepted

**Decision:** Use `PHILOX4X32_10_V1` as the deterministic counter-based RNG for Monte Carlo experiments and reproducible randomized tests. Continue to use an OS-backed cryptographically secure source for runtime gameplay.

**Rationale:** A counter-based generator allows each trial/spin/reel draw to be addressed independently. This makes trial results reproducible regardless of worker scheduling, chunk boundaries, or worker count when the counter-coordinate contract is followed.

**Consequences:** The implementation must follow the exact 10-round algorithm, constants, word widths, seed/key mapping, counter layout, and unbiased bounded-integer mapping in `06_RNG_AND_REPRODUCIBILITY.md`. It must include the published core test vector and project-specific golden vectors. This generator is for simulation, not a cryptographic security boundary.


## ADR-018 — Session initial VC allowance is an explicit ledger entry

**Status:** Accepted

**Decision:** Each new emulator session receives exactly one `SESSION_INITIAL_VC_GRANT` entry, created atomically with the session and its initial balance projection. The amount is supplied by a platform-managed, versioned Demo Session Policy. The grant is a non-monetary demo allowance, not a financial transaction.

**Rationale:** An auditable ledger must explain the entire virtual balance, including its initial value. A hidden initial balance would break reconciliation and replay of session accounting.

**Consequences:** The client cannot select or increase the grant. Each session has an isolated allowance; balances cannot be transferred between sessions. A failed session-creation transaction creates neither the session nor the grant.

## ADR-019 — Model Execution Plan is a derived immutable compilation artifact

**Status:** Accepted

**Decision:** Validated immutable Model Snapshots may be compiled into an immutable `ModelExecutionPlan` bound to the exact snapshot hash, model schema version, Mathematical Engine build/capability version, and execution-plan compiler version.

**Rationale:** The emulator and high-volume simulator require an efficient representation, but optimization must not create a second mathematical definition or permit semantic drift.

**Consequences:** The plan is never user-editable and is not a Model Version. It may be cached or rebuilt from its source snapshot. It may be used only when its full compatibility identity matches, and its behavior must be proven equivalent to the reference Mathematical Core.


## ADR-020 — Hexagonal modular monolith repository layout

**Status:** Accepted

**Decision:** Implement SLOT LAB as a single Go modular monolith with hexagonal layering (`mathcore` ← `domain` ← `app` ← `adapt/*`) in a monorepo that also contains the React client. Run API and the bounded worker pool inside one OS process for v1.

**Rationale:** Matches the dependency direction in `10_APPLICATION_BOUNDARIES_AND_API_CONTRACT.md`, keeps the Mathematical Core free of I/O, and avoids premature microservice or multi-process complexity for a single-node private lab.

**Consequences:** Package import direction must be enforced. Worker extraction into a second process remains an evolution option when measured load requires it. Full layout is recorded in `docs/superpowers/specs/2026-12-04-slot-lab-system-design.md`.


## ADR-021 — Private-lab single-user access for v1

**Status:** Accepted

**Decision:** Ship v1 as a single-user private lab: default HTTP bind to loopback (`127.0.0.1`); require an optional shared gate token (`SLOT_LAB_GATE_TOKEN`) when binding outside loopback. Do not implement multi-user authentication, tenancy, or public SaaS access control in v1.

**Rationale:** `12_SECURITY_RELIABILITY_AND_OBSERVABILITY.md` requires an explicit access assumption before exposure beyond a trusted local environment. Private-lab mode unblocks implementation without prematurely selecting an identity provider.

**Consequences:** Public or multi-user deployment is blocked until a superseding ADR defines authentication, authorization, quotas, and CSRF/CORS policy. Resource limits and declarative model safety still apply.


## ADR-022 — PostgreSQL access via pgx, sqlc, and goose

**Status:** Accepted

**Decision:** Use `pgx` as the PostgreSQL driver, `sqlc` for typed SQL query generation, and `goose` for schema migrations. Do not introduce a general-purpose ORM for v1.

**Rationale:** Transaction boundaries, exact numeric storage, immutable rows, and job leases require explicit SQL control. sqlc preserves type safety without hiding persistence semantics behind an ORM.

**Consequences:** SQL and migration files are first-class artifacts under `backend/`. Query packages regenerate from SQL. Persistence adapters implement ports defined by the application layer.


## ADR-023 — HTTP and frontend implementation stack

**Status:** Accepted

**Decision:** Use `chi` with Go `net/http` for the application API. Use Vite + React + TypeScript for the SPA. Prefer environment variables plus a local config file for process configuration. Use Go `math/big.Rat` as the canonical exact rational representation in the Mathematical Core.

**Rationale:** These libraries are mature, low-ceremony, and sufficient for a single-node private lab without locking the domain to a heavy framework. `math/big.Rat` satisfies the exact-arithmetic contract without a third-party numeric dependency.

**Consequences:** OpenAPI may describe the HTTP contract; the client remains presentation-only while the server is reachable. Hot-path integer `ModelExecutionPlan` arithmetic remains allowed under ADR-019 with mandatory parity tests against the rational reference path. Offline local evaluation is governed by ADR-024.


## ADR-024 — TypeScript play-path math mirror for offline emulator

**Status:** Accepted

**Decision:** Maintain a TypeScript play-path mathematical mirror under `frontend/src/mathcore` that implements the reference 3×5 Paylines and All Ways profiles for local spins when the lab HTTP API is unreachable. Go `internal/mathcore` remains the sole authoritative kernel for online sessions, validation, exact analysis, Monte Carlo, and publication. Offline mode exposes `/play` and a local graph Model Builder (`/builder`). Math Lab UI remains hidden offline. Offline exact analysis is `UNAVAILABLE`. Local builder drafts persist in versioned browser storage; game sessions stay in-memory.

**Rationale:** Private-lab operators need a usable graphical emulator without a running Go process. Duplicating the full analytical surface in the browser would increase drift risk; a narrow play-path mirror with strip checksum and spin/round parity tests keeps offline continuity without replacing the server kernel.

**Consequences:**

- ADR-002 / ADR-006 remain in force for online play: the client must not invent outcomes for server sessions.
- Offline outcomes are non-authoritative, in-memory, and clearly labeled; they MUST NOT feed server publication, analysis reports, or durable ledgers.
- Local builder publication is a demo/local catalog entry for the offline emulator only.
- The TS mirror MUST use exact rational arithmetic (bigint numerator/denominator) on payout paths and MUST match reference strip SHA-256 checksums.
- Supported offline play profiles include the builtin `ref-3x5-paylines-v1` and `ref-3x5-allways-v1` plus locally compiled 3×5 definitions. 3×3 offline play is `UNAVAILABLE`.
- Authoring graph documents MAY be stored on API drafts as `graph_document`; mathematical hashes remain definition-only.
- Normative detail: `docs/specs/16_FRONTEND_OFFLINE_MATHCORE.md` and `docs/specs/SLOT_LAB_MODEL_BUILDER_SPEC/`.
