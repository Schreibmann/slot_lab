---
document_id: SLOT-LAB-SECURITY-RELIABILITY-OBSERVABILITY
document_version: 1.0.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: platform-safety-and-operations
---

# Security, Reliability, and Observability

## 1. Purpose

This document defines the minimum security and operational controls for a server-authoritative emulator and mathematical research application. Although the product uses virtual credits only, it executes user-configurable models and potentially expensive computations; it must be protected against malformed definitions, resource exhaustion, data corruption, and unauthorized access.

## 2. Trust boundaries

Treat the following as untrusted inputs:

- all browser requests and client state;
- model definitions edited by a user;
- uploaded/imported model files, if import is later enabled;
- simulation parameters and requested sample sizes;
- report/export parameters;
- any external metadata.

The Go backend, validated immutable snapshots, PostgreSQL transactions, and server-generated outcomes form the trusted execution boundary.

The client MUST NOT be trusted to select official reel stops, calculate authoritative payouts, validate publication eligibility, or update balances.

## 3. Model-definition safety

Model Builder is declarative. It MUST NOT accept arbitrary Go plugins, dynamic libraries, shell commands, JavaScript functions, Python scripts, WebAssembly modules, or unrestricted formula code as model behavior.

If a future expression feature is approved, it must use a restricted, typed, deterministic expression language with:

- a small allowlisted operator set;
- no filesystem, network, clock, environment, or reflection access;
- bounded execution cost;
- explicit numeric semantics;
- static validation;
- versioned evaluation behavior.

## 4. Complexity and resource limits

The backend must validate model and job complexity before execution. Limits SHOULD cover:

- reel count and strip length;
- visible rows and total visible cells;
- number of paylines;
- maximum All Ways count;
- number of symbols and paytable entries;
- feature-state count and maximum bonus-spin count;
- exact-analysis state-space size;
- maximum rational numerator/denominator growth;
- Monte Carlo sample size;
- concurrent and queued jobs;
- job CPU time, memory, and report size.

Limits must be configurable, observable, and included in a clear error response. A request must not silently run with a lower sample count or a truncated definition.

## 5. Access and deployment security

The application must define an access policy before being exposed beyond a trusted local environment. The initial deployment may be single-user or private, but that assumption must be explicit.

At minimum:

- do not expose PostgreSQL directly to browsers;
- restrict database credentials to the application;
- use TLS where traffic crosses an untrusted network;
- protect state-changing requests against cross-site request forgery when cookie-based authentication is used;
- validate origins and CORS policy;
- apply rate limits to state-changing and expensive operations;
- enforce resource quotas per user/session when multi-user access is enabled;
- store secrets outside source control;
- redact credentials and sensitive tokens from logs.

Authentication/authorization technology is intentionally not selected in this design package. Public deployment is blocked until the access-control policy is designed and tested.

## 6. RNG security

Runtime gameplay uses a cryptographically secure OS-backed random source and unbiased bounded selection. An RNG failure stops the spin. The application must never silently downgrade to a predictable PRNG.

Simulation seeds are reproducibility metadata, not gameplay secrets. They must be stored and exposed only according to experiment visibility policy.

## 7. No adaptive or player-targeted odds

The system MUST NOT modify reel probabilities, paytables, payout scales, bonus triggers, or future outcomes based on:

- current or historical virtual balance;
- previous wins or losses;
- session duration;
- user identity or behavior;
- stake changes;
- time of day;
- client animation or response timing.

A model version is fixed. Any mathematical change requires a new draft and version.

## 8. Reliability requirements

- committed game outcomes must survive client disconnects and application restarts;
- duplicate commands must not duplicate stakes, spins, or payouts;
- a worker failure must not mark a partial report as complete;
- stale workers must not commit after losing a job lease;
- a failed database transaction must not be reported as a successful state change;
- model publication must be atomic with its eligibility checks;
- recovery must preserve immutable model hashes and accounting reconciliation.

## 9. Observability

Use structured logs, metrics, and trace/correlation identifiers.

### 9.1 Application metrics

- request count, latency, and error rate by use case;
- active game sessions and active rounds;
- spin execution latency;
- model validation duration and failure categories;
- job queue depth, wait time, active workers, duration, retries, and failures;
- simulation throughput (trials/sec);
- exact-analysis state throughput;
- cancellation latency;
- PostgreSQL connection/transaction health.

### 9.2 Mathematical diagnostics

- evaluator invariant failures;
- payout reconciliation failures;
- invalid model-definition counts by rule;
- theoretical vs empirical metric comparisons for validation fixtures;
- RNG failures and bounded-selection retry counts.

Do not log every random value or every simulation trial by default. Detailed trial traces are opt-in, bounded diagnostic artifacts.

### 9.3 Correlation

A request, job, experiment, session, paid round, and physical spin should have stable identifiers that can be correlated in logs and reports without exposing sensitive data.

## 10. Error handling

Errors must be classified into validation, business-rule conflict, resource limit, transient infrastructure failure, and internal invariant failure.

Internal panics or unexpected errors must be logged with correlation context. Clients receive stable error codes and safe messages, not stack traces or secrets.

An invariant failure in the Mathematical Core is a high-severity defect. The system must fail the current operation safely and preserve enough diagnostics for investigation.

## 11. Retention and privacy

The product should define retention rules for sessions, outcomes, experiments, reports, and logs. Deletion of user-facing data must not silently mutate immutable published mathematical versions or audit facts required for integrity.

If multiple users are supported, ownership and access boundaries must apply consistently to drafts, snapshots, experiments, sessions, and reports.

## 12. Acceptance criteria

- [ ] The public client is not trusted for outcomes or payout calculations.
- [ ] Model definitions cannot execute arbitrary code.
- [ ] Model/job complexity limits are enforced.
- [ ] Runtime RNG cannot silently downgrade.
- [ ] No adaptive player-targeted odds exist.
- [ ] Database and secret boundaries are protected.
- [ ] Game and job state survives supported restart scenarios.
- [ ] Structured logs and operational metrics are available.
- [ ] Mathematical invariant failures are observable and fail safely.
- [ ] Public exposure is blocked until access-control policy is approved.
