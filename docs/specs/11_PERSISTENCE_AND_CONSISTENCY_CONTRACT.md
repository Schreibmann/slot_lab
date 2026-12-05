---
document_id: SLOT-LAB-PERSISTENCE-AND-CONSISTENCY-CONTRACT
document_version: 1.1.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: postgres-persistence-and-transaction-boundaries
---

# Persistence and Consistency Contract

## 1. Purpose

This document defines persistence responsibilities, immutable-record rules, transactional boundaries, and consistency guarantees for the initial PostgreSQL-backed deployment. It does not prescribe final SQL DDL, indexes, or ORM selection.

## 2. PostgreSQL role

PostgreSQL is the primary durable store for:

- Math Model identities and metadata;
- mutable Model Drafts and revision history;
- immutable Model Snapshots and Model Versions;
- Validation Reports and Publications;
- Game Sessions, Game Rounds, Spin Outcomes and virtual-credit ledger entries;
- Experiments, jobs, checkpoints, and reports;
- audit facts and operational metadata required for recovery.

The initial system does not require Redis or a separate message broker. PostgreSQL is sufficient as the durable source of truth for application records and the bounded job queue.

## 3. Persistence principles

1. Mutable authoring state is stored separately from immutable published state.
2. Published Model Versions and completed reports are append-only.
3. All probability-affecting data required for reproduction is stored in the Model Snapshot or referenced by immutable content hash.
4. A Game Session pins one exact Model Version or explicitly marked preview snapshot.
5. A Game Round and its balance-ledger effects are committed consistently.
6. Every state-changing command has idempotency protection.
7. Cached/denormalized values must be reconcilable to authoritative records.
8. The database must not contain binary floating-point columns for payout-critical amounts or probabilities.

## 4. Conceptual persistence groups

The logical persistence model SHOULD be grouped by domain:

### 4.1 Authoring and catalog

- model identity;
- model draft;
- draft revision;
- model snapshot;
- model version;
- validation report;
- publication record;
- template definition.

### 4.2 Emulator

- game session;
- game round;
- physical spin outcome;
- feature-state snapshot;
- virtual account/balance projection;
- immutable virtual-credit ledger entry;
- idempotency record.

### 4.3 Math Lab

- experiment definition;
- experiment snapshot reference;
- calculation/simulation job;
- job lease/attempt/checkpoint;
- immutable experiment report;
- report artifact/export reference.

### 4.4 Platform and audit

- engine build/capability metadata;
- immutable Demo Session Policy versions;
- schema migration metadata;
- audit event;
- operational correlation metadata.

These are conceptual groups, not a required one-table-per-entity schema.

## 5. JSON and relational data

Model Definition is naturally structured and may be stored as schema-versioned JSON (for example PostgreSQL JSONB), provided that:

- the application validates it against a known schema;
- canonicalization is deterministic;
- immutable snapshots are content-addressed;
- critical searchable identity/status/ownership fields remain queryable;
- hash calculation uses canonical mathematical content, not PostgreSQL's incidental JSON serialization.

Frequently queried lifecycle state, ownership, model version, job state, session status, timestamps, and foreign-key relationships SHOULD be represented relationally.

Large exports and raw simulation artifacts MAY be stored outside the relational row in a future object store. PostgreSQL remains the source of truth for their identity, checksum, and lifecycle.

## 6. Exact numeric persistence

Payout-critical data MUST NOT be stored as `real`, `double precision`, or another binary floating-point database type.

Exact values may be stored as:

- bounded integer atomic units when the domain guarantees exact divisibility; or
- normalized rational numerator/denominator values using exact integer/decimal database types.

The persistence design must support large values and explicit denominator limits. It must preserve normalization and sign rules. Display-formatted decimals are derived values and are not authoritative accounting data.

Probabilities and weights must be stored as exact integer weights or exact rational values according to the probability-source definition.

## 7. Transaction boundaries

### 7.1 Draft update

A draft update uses optimistic concurrency:

- caller supplies expected revision;
- persistence verifies the current revision;
- the definition is saved as a new revision;
- a stale update fails without overwriting newer work.

### 7.2 Snapshot and validation

Snapshot creation stores canonical immutable content and its hash. Validation reports reference that exact snapshot. A validation result cannot be reused for a different hash.

### 7.3 Version and publication

Candidate Model Version creation and publication are distinct domain operations. Publication must verify a passing validation report that matches the exact version snapshot and current engine compatibility policy.

### 7.4 Paid-round start

Creation of the paid round, stake debit, balance projection update, and idempotency result MUST be atomic.

### 7.5 Spin outcome persistence

A physical spin outcome and its feature-state transition MUST be persisted consistently. A committed result is never regenerated due to a client retry.

### 7.6 Round settlement

The aggregate payout credit, balance projection update, round terminal state, and final idempotency response MUST be committed atomically.

### 7.7 Job completion

A worker may commit a job result only while it owns a valid lease. Job terminal state and immutable result/report reference are committed atomically.

## 8. Idempotency and uniqueness

Idempotency keys MUST be scoped to the relevant actor/session and command class. The database must enforce uniqueness to prevent concurrent duplicate execution.

The idempotency record stores:

- key and scope;
- request payload hash;
- operation status;
- committed response/result reference;
- creation and expiry/retention metadata.

If a key is reused with a different payload hash, the request fails with an idempotency conflict.

## 9. Optimistic concurrency and locking

Draft editing uses optimistic revision checks. Session mutation uses a session revision or transactional lock to ensure one command advances a session at a time. Job claims use a lease/claim protocol that prevents multiple workers from committing the same attempt.

Lock scope must be narrow. Expensive mathematical computation should not hold a long database transaction open. Compute from immutable snapshots, then commit results after validating the relevant lease/state version.

## 10. Append-only records

The following records are immutable after successful creation, except for strictly non-mathematical retention metadata:

- Model Snapshot;
- published Model Version;
- completed Validation Report;
- Publication event/history;
- committed Spin Outcome;
- settled Game Round;
- virtual-credit ledger entry;
- completed Experiment Report.

Withdrawal, correction, migration, or supersession is represented by a new record or status event. Historical mathematical content must not be overwritten.

## 11. Ledger integrity

Virtual balance is derived from ledger entries or maintained as a transactionally updated projection.

The initial ledger distinguishes:

- `SESSION_INITIAL_VC_GRANT` (one system-issued, non-monetary demo allowance per created session);
- paid-round stake debit;
- completed-round payout credit;
- voided-round stake reversal, only when no official Spin Outcome was committed.

The `SESSION_INITIAL_VC_GRANT` entry is created atomically with session creation and the initial balance projection. Its amount comes from a platform-managed, versioned Demo Session Policy, whose identifier/version is retained. A uniqueness invariant permits exactly one initial-grant entry per session. Clients cannot choose or increase the grant, and balances cannot be transferred between sessions. It is not a deposit, purchase, payment, or monetary top-up. Administrative/test adjustments are not part of the initial public workflow and require a separately audited capability if introduced.

No deposit, purchase, transfer, cash-out, redemption, or money-conversion ledger type is allowed in the current product scope. The session initial VC grant is strictly a non-monetary demo allowance and MUST NOT be represented using a financial transaction type.

A reconciliation operation SHOULD verify that the cached balance equals the exact ledger sum. Reconciliation discrepancies are operational incidents and must not be hidden by rewriting ledger history.

## 12. Job durability

The jobs table/state store is durable. It must support queued jobs, lease ownership, attempt count, checkpoint metadata, cancellation request, terminal result, and error classification.

An in-memory worker channel may accelerate dispatch but cannot be the only source of queued work. Job claiming and lease renewal must be atomic.

## 13. Backup and recovery

The deployment must have a documented PostgreSQL backup and restore procedure. Recovery tests must verify:

- published model versions and hashes remain unchanged;
- session balances reconcile to ledger entries;
- active round state is recoverable;
- completed jobs and reports remain immutable;
- queued or leased jobs recover according to the job contract.

## 14. Acceptance criteria

- [ ] PostgreSQL is the durable source of truth.
- [ ] Draft updates are revision-controlled.
- [ ] Snapshots and published versions are immutable.
- [ ] Validation reports reference exact snapshot hashes.
- [ ] Payout-critical values are exact, not binary floating point.
- [ ] Game-round and ledger changes are transactionally consistent.
- [ ] Idempotency is enforced at the database boundary.
- [ ] Session concurrency is protected.
- [ ] Worker leases prevent stale result commits.
- [ ] Backup and restore preserve model, session, and experiment integrity.
