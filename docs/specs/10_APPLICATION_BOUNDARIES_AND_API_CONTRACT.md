---
document_id: SLOT-LAB-APPLICATION-BOUNDARIES-AND-API-CONTRACT
document_version: 1.1.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: application-use-cases-and-integration-contracts
---

# Application Boundaries and API Contract

## 1. Purpose

This document maps product capabilities to application-level responsibilities and defines protocol-neutral request/response semantics. It intentionally does not lock concrete URL paths, JSON field casing, HTTP framework, or generated client tooling.

## 2. Architectural style

The initial backend is a Go modular monolith. Modules are separated by responsibility and domain ownership, not deployed as independent microservices.

The frontend is React + TypeScript. It communicates with the backend through a versioned application API. The frontend is a presentation and interaction client, not a second game or math engine.

## 3. Logical application modules

### 3.1 Model Authoring

Owns:

- create model identity;
- create, clone, edit, and save drafts;
- manage draft revisions;
- produce immutable snapshots;
- expose templates and model metadata.

It does not publish unvalidated mutable drafts directly.

### 3.2 Validation and Model Analysis

Owns:

- schema and structural validation;
- semantic and probability validation;
- engine compatibility checks;
- exact metric requests;
- calibration requests;
- validation-report creation.

It delegates mathematical behavior to the shared Mathematical Core.

### 3.3 Publication and Catalog

Owns:

- candidate Model Version creation;
- publication eligibility;
- publishing and withdrawal records;
- catalog discovery and compatibility filtering;
- version pinning data supplied to session creation.

It does not mutate mathematical content.

### 3.4 Game Session Management

Owns:

- create/close/pause session;
- session state and version pinning;
- start and advance paid rounds;
- idempotency and concurrency control;
- virtual-balance/ledger orchestration;
- round history and replay retrieval.

It delegates all mathematical outcome calculations to the shared core.

### 3.5 Experiment Management

Owns:

- create experiment definition;
- capture immutable inputs and seeds;
- submit/cancel/query experiment jobs;
- retrieve results and reports;
- compare compatible experiment results.

It delegates execution to Simulation and the Mathematical Core.

### 3.6 Simulation and Job Coordination

Owns:

- durable job lifecycle;
- worker dispatch and leases;
- cancellation, retries, checkpoints and progress;
- resource quotas;
- aggregation and report completion.

It does not contain alternative game payout rules.

### 3.7 Shared Mathematical Core

Owns pure/domain computation for model validation semantics, reel-window construction, evaluation, features, payouts, exact arithmetic, and supported analytical primitives.

### 3.8 Persistence and Reporting

Persistence owns transaction boundaries and durable records. Reporting owns stable report composition and export formats. Neither may redefine mathematical semantics.

## 4. Dependency direction

Recommended dependency direction:

```text
React Client
    -> Application API
        -> Application Use Cases
            -> Domain Modules
                -> Mathematical Core
            -> Repository Interfaces
                -> PostgreSQL Adapters
            -> Job/Worker Coordination
                -> Mathematical Core
```

The Mathematical Core MUST NOT depend on application use cases, HTTP transport, PostgreSQL, frontend code, or worker scheduling.

Repository and transport adapters depend inward on domain contracts. Domain rules do not depend outward on concrete adapters.

## 5. Application command/query catalogue

The API should expose use cases grouped by domain rather than mirror database tables.

### 5.1 Model Builder commands

- create a model;
- create a draft from scratch;
- clone a draft or immutable version;
- update a draft using an expected revision;
- save a draft revision;
- create a snapshot;
- request validation;
- request theoretical analysis;
- request calibration;
- create a candidate immutable version;
- publish a version;
- withdraw a publication.

### 5.2 Model Builder queries

- get model and draft details;
- list drafts and versions;
- inspect a definition snapshot;
- get validation report;
- get analysis/calibration result;
- list built-in templates;
- compare model versions.

### 5.3 Emulator commands

- create session from a published version (atomically including one initial non-monetary VC grant);
- create explicitly marked preview session from a validated draft snapshot (with the same initial-grant accounting rule);
- start a paid round;
- advance a pending feature spin when user-triggered mode is enabled;
- pause/resume/close session;
- request a read-only replay.

### 5.4 Emulator queries

- list compatible published versions;
- get session state;
- get current round state;
- get session balance and ledger summary;
- list round history;
- get detailed round outcome.

### 5.5 Math Lab commands

- create an experiment;
- submit exact analysis;
- submit Monte Carlo simulation;
- cancel a job;
- request a report export.

### 5.6 Math Lab queries

- get experiment definition and status;
- get job progress;
- get immutable experiment report;
- compare reports with compatible definitions;
- get supported metric/capability catalogue.

## 6. Request semantics

State-changing commands MUST include:

- caller/session context where applicable;
- idempotency key;
- expected revision or expected state version when editing or advancing state;
- explicit immutable model/version reference where applicable.

The server MUST validate ownership/access policy before loading or mutating the referenced entity.

## 7. Response semantics

Commands that complete synchronously return the authoritative committed result. Long-running commands return a durable job reference and initial state; they do not hold an HTTP request open for the entire computation.

Responses MUST distinguish:

- accepted/queued;
- completed successfully;
- validation failure;
- conflict/stale revision;
- unsupported capability;
- resource limit exceeded;
- transient infrastructure error;
- internal invariant failure.

The client must not infer success from request submission alone.

## 8. Progress delivery

The initial product MAY use polling for job/session progress. Server-Sent Events or WebSocket delivery may be added when justified by UX needs.

A streaming channel is a notification transport, not the source of truth. Clients must be able to recover current state through a normal query after reconnecting.

## 9. API versioning and compatibility

The API contract, Model Definition schema, Mathematical Core capability version, and persisted report schema are separate versioned concerns.

A model schema may remain readable across an API version change. An API version change must not mutate published mathematical versions.

Breaking API changes require explicit versioning or a documented migration policy. Breaking model-definition changes require a schema migration/canonicalization strategy and compatibility validation.

## 10. Error taxonomy

The API SHOULD expose stable machine-readable error categories:

- `VALIDATION_ERROR`;
- `REVISION_CONFLICT`;
- `IDEMPOTENCY_CONFLICT`;
- `SESSION_STATE_CONFLICT`;
- `INSUFFICIENT_VIRTUAL_BALANCE`;
- `MODEL_NOT_PUBLISHED`;
- `MODEL_VERSION_WITHDRAWN`;
- `ENGINE_CAPABILITY_UNSUPPORTED`;
- `ANALYSIS_NOT_SUPPORTED`;
- `RESOURCE_LIMIT_EXCEEDED`;
- `JOB_NOT_CANCELLABLE`;
- `NOT_FOUND`;
- `FORBIDDEN`;
- `RATE_LIMITED`;
- `INTERNAL_ERROR`.

Error payloads may include field-level detail, current revision/state, and a correlation ID. They MUST NOT expose secrets or internal stack traces.

## 11. Frontend responsibilities

The frontend may:

- edit declarative form fields;
- perform local syntactic convenience checks;
- request validation and analysis;
- render server-provided mathematical outcomes;
- animate reels after the result is received;
- display progress and metrics;
- format exact amounts for display.

The frontend MUST NOT:

- choose official outcomes;
- apply its own payout implementation;
- update authoritative balances locally;
- decide that a model is publishable;
- alter published model definitions;
- present sampled estimates as theoretical values.

## 12. Acceptance criteria

- [ ] Application modules map to product capabilities and domain ownership.
- [ ] The Mathematical Core is independent of transport and persistence.
- [ ] All state-changing operations have idempotency/concurrency semantics.
- [ ] Long jobs are durable and queryable.
- [ ] The API returns authoritative server outcomes.
- [ ] The client is presentation-only for game mathematics.
- [ ] Error categories are stable and machine-readable.
- [ ] API, model schema, engine capability, and report schemas are versioned separately.
