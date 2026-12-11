---
document_id: SLOT-LAB-SYSTEM-DESIGN-V1
document_version: 1.1.0
project: SLOT-LAB
language: en
status: accepted
normative: true
scope: implementation-system-design
related_documents:
  - ../../specs/ARCHITECTURE_CONCEPT.md
  - ../../specs/DOMAIN_MODEL.md
  - ../../specs/10_APPLICATION_BOUNDARIES_AND_API_CONTRACT.md
  - ../../specs/11_PERSISTENCE_AND_CONSISTENCY_CONTRACT.md
  - ../../specs/14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md
  - ../../specs/15_ARCHITECTURE_DECISION_LOG.md
  - ../../specs/16_FRONTEND_OFFLINE_MATHCORE.md
---

# SLOT LAB — System Design (v1)

## 1. Purpose

This document records the accepted **implementation-level** system design for SLOT LAB v1. It refines the architecture baseline in `docs/specs/` into concrete runtime topology, repository layout, module boundaries, persistence grouping, access mode, and library choices.

Product semantics (mathematics, lifecycles, RNG, jobs, sessions) remain governed by the normative contracts in `docs/specs/`. If this document conflicts with an approved mathematical model specification, the mathematical specification takes precedence for probability and payout behavior.

## 2. Confirmed product and access constraints

| Concern | Decision |
|---|---|
| Backend / math core | Go |
| Frontend | React + TypeScript |
| Style | Modular monolith (hexagonal) |
| Deployment | One application process on one node |
| Database | PostgreSQL |
| Economy | Virtual credits (`VC`) only |
| Access mode (v1) | **Single-user / private lab** |

### 2.1 Private-lab access

v1 assumes one operator on a trusted host:

- HTTP listen address defaults to `127.0.0.1`.
- Optional shared gate token (`SLOT_LAB_GATE_TOKEN`) is required when binding outside loopback.
- No multi-user identity, tenant isolation, or public SaaS auth in v1.
- Public or multi-user deployment is blocked until a superseding access-control ADR is accepted.

## 3. Approaches considered

| Approach | Verdict |
|---|---|
| **Hexagonal modular monolith** (domain / app / adapters) | **Accepted** — matches dependency direction in `10_APPLICATION_BOUNDARIES_AND_API_CONTRACT.md`, isolates the Mathematical Core, supports roadmap Phases 1–6 |
| Feature-folder monolith only | Rejected — higher risk of duplicating payout rules between Emulator and Simulation |
| Separate API + worker OS processes in v1 | Rejected — unnecessary ops complexity for single-user; worker extraction remains a later evolution step |

## 4. Runtime topology

One Go OS process hosts the HTTP API and a bounded in-process worker pool. PostgreSQL is the sole durable store.

```mermaid
flowchart TB
  Browser[React_Client] -->|HTTP_JSON| API[Go_HTTP_API]
  subgraph Process[Single_Go_Process]
    API --> UC[Application_UseCases]
    UC --> Dom[Domain_Modules]
    Dom --> Core[Mathematical_Core]
    UC --> Jobs[Job_Coordinator]
    Jobs --> Pool[Bounded_Worker_Pool]
    Pool --> Core
    UC --> Ports[Repository_Ports]
    Jobs --> Ports
    Ports --> PGAdapt[PostgreSQL_Adapters]
  end
  PGAdapt --> DB[(PostgreSQL)]
```

Rules:

- Interactive request handling and background workers share the process but use **separate concurrency budgets**.
- Durable job state lives only in PostgreSQL. An in-memory channel may wake workers; it is not the source of truth.
- No Redis, Kafka, NATS, Kubernetes, or object storage in v1.

## 5. Repository layout

Monorepo:

```text
slot_lab/
  docs/specs/                 # normative product contracts
  docs/superpowers/specs/     # accepted implementation designs
  docs/superpowers/plans/     # implementation plans
  backend/
    cmd/slotlab/              # single binary: API + workers
    internal/
      mathcore/               # pure mathematical kernel — no I/O
      domain/                 # aggregates and invariants by area
      app/                    # use-case orchestration
      ports/                  # repository, clock, RNG interfaces
      adapt/
        http/                 # transport adapters
        postgres/             # SQL adapters
        rng/                  # CSPRNG + Philox adapters
      platform/               # config, logging, metrics, limits
    migrations/               # goose SQL migrations
    api/openapi/              # versioned OpenAPI definitions
  frontend/
    src/
      mathcore/               # TS play-path math mirror (offline 3×5 only; ADR-024)
      play/                   # Pixi emulator UI (/play)
        offline/              # connectivity probe + LocalEmulator
        engine/               # Pixi stage/reels (presentation only)
      ModelBuilder.tsx        # visual RU builder (/builder)
      builder/                # builder sections / wire mapping
      api.ts                  # HTTP JSON client
    dist/                     # Vite build served by Go
  docker-compose.yml          # local private-lab Postgres + app
```

Offline note: when `GET /api/v1/catalog` is unreachable, the SPA mounts only `/play/*` and evaluates spins in `frontend/src/mathcore`. See `docs/specs/16_FRONTEND_OFFLINE_MATHCORE.md`.

### 5.1 Dependency direction

```text
mathcore  <-  domain  <-  app  <-  adapt/*
```

- `mathcore` MUST NOT import `app`, `adapt`, HTTP, or PostgreSQL packages.
- Repository and transport adapters depend inward on domain/ports contracts.
- Import direction is enforced by package layout and reviewed in CI/tests.

## 6. Logical modules → packages

| Module | Owns | Packages |
|---|---|---|
| Mathematical Core | Definition validation semantics, compile plan, grid, evaluators, features, payouts, exact metrics primitives | `internal/mathcore` (authoritative); `frontend/src/mathcore` offline play-path mirror for reference 3×5 only |
| Model Authoring | MathModel, Draft, revisions, templates, clone | `internal/domain/authoring`, `internal/app/authoring` |
| Validation and Analysis | Snapshot validation, reports, exact-analysis requests | `internal/domain/validation`, `internal/app/validation` |
| Publication and Catalog | ModelVersion, Publication, catalog queries | `internal/domain/catalog`, `internal/app/catalog` |
| Game Sessions | Session, Round, ledger, idempotency | `internal/domain/emulator`, `internal/app/emulator` |
| Experiments | Experiment definitions and reports | `internal/domain/experiment`, `internal/app/experiment` |
| Simulation / Jobs | Queue, leases, chunks, workers | `internal/app/jobs`, `internal/adapt/postgres/jobs` |
| Persistence | Transaction boundaries, immutable records | `internal/adapt/postgres/*` |
| Platform | Config, limits, observability, gate token | `internal/platform` |

## 7. Mathematical Core design

Responsibilities match `05_MATHEMATICAL_CORE_CONTRACT.md`:

1. Interpret a validated immutable Model Definition / Snapshot.
2. Build visible grids from reel stops.
3. Evaluate Paylines and All Ways.
4. Evaluate Scatter and feature transitions (including non-retriggerable Free Spins).
5. Calculate exact awards and aggregate paid-round results.
6. Expose primitives needed by exact analysis.

Constraints:

- Pure functions of `(ModelSnapshot, input, RNG interface, engine version)`.
- No global RNG, wall clock, network, database, or mutable process-wide config inside `mathcore`.
- Canonical exact arithmetic: Go `math/big.Rat` (normalized numerator/denominator).
- Binary floating point is forbidden on payout-critical paths.
- Validated snapshots may compile to an immutable `ModelExecutionPlan` (ADR-019) using checked integer coefficients under a proven common denominator; parity tests against the reference evaluator are mandatory.
- Stop-index APIs support exact enumeration and golden tests; RNG-injected APIs support play and Monte Carlo.
- v1 geometries: `3×5` and `3×3`. Evaluation modes: Paylines and All Ways. Features: Wild, Scatter, Free Spins as defined by model fixtures.

## 8. Dual RNG

| Use | Implementation |
|---|---|
| Runtime gameplay | OS-backed CSPRNG adapter; unbiased bounded integers; internal state never returned to clients |
| Experiments / Monte Carlo | `PHILOX4X32_10_V1` with trial-coordinate addressing for partition-independent reproducibility |

Adapters live in `internal/adapt/rng`. Domain and mathcore depend only on narrow RNG interfaces in `ports` / `mathcore`.

## 9. Game session and accounting

- Standard sessions pin one published Model Version for life.
- Preview sessions are explicitly marked and pin an immutable unpublished snapshot.
- Session creation atomically writes the session, one `SESSION_INITIAL_VC_GRANT` ledger entry (from a versioned Demo Session Policy), balance projection, and idempotency record.
- Paid round flow: validate → atomic stake debit + round create → base spin (+ Free Spins) → atomic aggregate payout credit + settlement.
- Ledger is append-only; reversals are compensating entries.
- Per-session command serialization (or equivalent) plus scoped idempotency keys prevent duplicate stakes/payouts.

## 10. Jobs and workers

Supported job types:

- `MODEL_VALIDATION`
- `EXACT_ANALYSIS`
- `PAYOUT_CALIBRATION`
- `MONTE_CARLO_SIMULATION`
- `REPORT_EXPORT`

Lifecycle, leases, checkpoints, and cancellation follow `08_SIMULATION_ENGINE_AND_JOB_CONTRACT.md`. Progress delivery in v1 is HTTP polling. SSE/WebSocket may be added later as notification-only transports.

## 11. Persistence design

PostgreSQL stores relational identity/lifecycle fields and schema-versioned JSONB for Model Definitions (validated and canonicalized before hashing).

### 11.1 Conceptual table groups

**Authoring / catalog**

- models, drafts, draft_revisions, snapshots (content hash), versions, validation_reports, publications, templates

**Emulator**

- sessions, rounds, spin_outcomes, ledger_entries, balance_projections, idempotency_keys

**Math Lab**

- experiments, jobs, job_leases, checkpoints, reports

**Platform**

- engine_builds, demo_session_policies, schema_migrations

### 11.2 Consistency rules

From `11_PERSISTENCE_AND_CONSISTENCY_CONTRACT.md`:

- No `real` / `double precision` for payout-critical amounts or probabilities.
- Draft updates use optimistic concurrency on expected revision.
- Round + ledger effects commit atomically.
- Job terminal state and report reference commit only under a valid worker lease.
- Published versions and completed reports are append-only / immutable.

## 12. Concrete technology choices (v1)

| Concern | Choice |
|---|---|
| DB driver / queries | pgx + sqlc |
| Migrations | goose |
| HTTP | chi + `net/http` |
| Config | environment variables + local config file |
| Exact rationals | `math/big.Rat` |
| Frontend tooling | Vite + React + TypeScript |
| Local orchestration | `docker-compose.yml` (PostgreSQL + app) |

These choices are recorded as ADR-020 through ADR-023 in `docs/specs/15_ARCHITECTURE_DECISION_LOG.md`.

## 13. Frontend architecture

One SPA with three surfaces:

1. **Emulator** — session controls, reel presentation, history, replay (server outcomes only).
2. **Model Builder** — declarative editor, revision save, validation feedback.
3. **Math Lab** — experiments, job progress, metrics with explicit method labels (target / analytical / empirical).

Shared code: typed API client, routing, display formatting of exact amounts. The client MUST NOT implement authoritative payout, probability, publication eligibility, or balance mutation logic.

## 14. Security and observability (private lab)

- Default bind: localhost; optional gate token for non-loopback.
- PostgreSQL credentials never exposed to the browser.
- Model definitions are declarative data only; no user-supplied executable code.
- Hard configurable resource limits on strip sizes, job samples, concurrency, and rational growth.
- Structured logs and metrics: interactive round latency, API errors, job queue depth, worker duration, validation failures, persistence failures, engine/model versions.

## 15. Delivery sequence

Aligned with `14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md`:

1. Mathematical Core foundation + golden/property tests
2. Persistence + Model Builder lifecycle (draft → validate → version → publish)
3. Exact analysis workflow
4. Simulation jobs + Monte Carlo
5. Slot Emulator sessions and ledger
6. Full React integration and hardening

## 16. Explicitly out of scope for v1

- Real-money features, payments, cash-out
- Multi-user auth / multi-tenant isolation / public SaaS
- Message brokers, Redis, Kubernetes
- Separate worker cluster
- Object storage for large artifacts
- Advanced mechanics (Cluster Pays, Cascading, Megaways-like, etc.) without new mathematical specs

## 17. Acceptance of this design

This design is accepted when:

- [x] Hexagonal modular monolith and single-process topology are agreed
- [x] Private-lab access mode is explicit
- [x] Repository layout and dependency rules are recorded
- [x] Module → package mapping is recorded
- [x] Persistence groups and stack defaults are recorded
- [x] Corresponding ADRs are added to the Architecture Decision Log
- [x] Phase 1 implementation plan exists under `docs/superpowers/plans/`
