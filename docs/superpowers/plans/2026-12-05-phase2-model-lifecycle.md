# Phase 2 — Model Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Model Builder lifecycle use cases — create/clone draft, optimistic save, immutable snapshot + content hash, validation report, model version, publish/withdraw — with testable repository ports and an in-memory adapter, without third-party package installs.

**Architecture:** Hexagonal modular monolith. Domain + app depend on ports; `adapt/memory` implements ports for Phase 2A. PostgreSQL (pgx/sqlc/goose) is **Phase 2B**, deferred until dependency installs are explicitly allowed (project rule: never install).

**Tech Stack:** Go 1.22+ stdlib only for 2A (`encoding/json`, `crypto/sha256`, `sync`, `testing`). Math validation delegates to `internal/mathcore`.

## Global Constraints

- One feature branch: `feat/phase2-model-lifecycle` (already created).
- `mathcore` remains free of app/persistence imports.
- No `go get` / npm / tool installs in Phase 2A.
- Optimistic concurrency: draft updates require expected revision.
- Snapshots/versions/publications are immutable once created.
- Stale validation (report snapshot hash ≠ current candidate) cannot publish.
- Binary float forbidden for payout-critical data (definitions use mathcore `Rat` / integer weights).
- Update [README.md](../../../README.md) status checkboxes when deliverables land.

## Scope split

| Slice | Deliverable | Status in this plan |
|---|---|---|
| **2A** | Domain + ports + memory adapter + use cases + tests | Implement now |
| **2B** | PostgreSQL schema, sqlc, goose, HTTP API | Separate plan after installs allowed |

## File map (2A)

| Path | Responsibility |
|---|---|
| `backend/internal/domain/authoring/ids.go` | ID types |
| `backend/internal/domain/authoring/model.go` | MathModel aggregate |
| `backend/internal/domain/authoring/draft.go` | Draft + revision rules |
| `backend/internal/domain/authoring/snapshot.go` | Snapshot + canonical hash |
| `backend/internal/domain/authoring/validation.go` | ValidationReport |
| `backend/internal/domain/authoring/version.go` | ModelVersion |
| `backend/internal/domain/authoring/publication.go` | Publication / withdrawal |
| `backend/internal/domain/authoring/errors.go` | Domain errors |
| `backend/internal/ports/authoring.go` | Repository interfaces |
| `backend/internal/adapt/memory/authoring.go` | In-memory repos |
| `backend/internal/app/authoring/service.go` | Use cases |
| `backend/internal/app/authoring/*_test.go` | Use-case tests |

---

### Task 1: Domain types, errors, content hash

**Files:** create domain/authoring packages listed above (except publication wire-up can be stubbed until Task 3).

**Produces:** `MathModel`, `Draft`, `Snapshot`, `CanonicalHash(definitionJSON []byte) string`, typed IDs, errors `ErrNotFound`, `ErrRevisionConflict`, `ErrInvalidTransition`, `ErrStaleValidation`.

- [ ] **Step 1:** Write failing tests for hash stability and revision bump helpers.
- [ ] **Step 2:** Implement domain types + `CanonicalHash` = SHA-256 hex of canonical JSON bytes (caller supplies already-canonical JSON).
- [ ] **Step 3:** `go test ./internal/domain/authoring -count=1` PASS; commit.

### Task 2: Ports + memory adapter

**Produces:** `ModelRepository`, `DraftRepository`, `SnapshotRepository`, `ValidationRepository`, `VersionRepository`, `PublicationRepository` with create/get/list/update-if-revision methods.

- [ ] **Step 1:** Define interfaces in `ports/authoring.go`.
- [ ] **Step 2:** Implement thread-safe memory store; tests for revision conflict on draft update.
- [ ] **Step 3:** Commit.

### Task 3: Application service use cases

**Produces:** `Service` methods:

- `CreateModel(name string) (MathModel, Draft, error)`
- `SaveDraft(draftID, expectedRev int64, def json/raw, name string) (Draft, error)`
- `CreateSnapshot(draftID string) (Snapshot, error)`
- `ValidateSnapshot(snapshotID string) (ValidationReport, error)` — calls `mathcore` structural validate when definition maps; otherwise record structural errors
- `CreateVersion(snapshotID, validationReportID string) (ModelVersion, error)` — requires passing report for same hash
- `Publish(versionID string) (Publication, error)`
- `Withdraw(publicationID string) (Publication, error)`
- `CloneDraft(sourceDraftID string) (Draft, error)` / `CloneVersion(versionID string) (MathModel, Draft, error)`

- [ ] **Step 1:** Failing end-to-end test: create → save → snapshot → validate → version → publish → withdraw; plus stale revision and stale validation failures.
- [ ] **Step 2:** Implement service.
- [ ] **Step 3:** Tests PASS; commit.

### Task 4: README status

- [ ] Mark Phase 2 in-progress items done for 2A (domain/memory/use cases); leave PG/HTTP unchecked.
- [ ] Commit; open PR or merge to `main` when user requests.

## Phase 2A exit criteria

- [ ] Full authoring lifecycle works against memory ports
- [ ] Optimistic concurrency enforced
- [ ] Immutable snapshot hash gates version/publish
- [ ] No third-party modules in `go.mod`
- [ ] `go test ./internal/... -count=1` PASS

## Phase 2B (later)

PostgreSQL DDL, goose, pgx/sqlc, HTTP (chi) — only after explicit permission to add dependencies.
