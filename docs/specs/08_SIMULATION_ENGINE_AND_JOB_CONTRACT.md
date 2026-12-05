---
document_id: SLOT-LAB-SIMULATION-ENGINE-AND-JOB-CONTRACT
document_version: 1.0.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: background-analysis-and-simulation
---

# Simulation Engine and Job Contract

## 1. Purpose

This document defines the responsibilities and lifecycle of long-running exact-analysis, calibration, validation, and Monte Carlo jobs. It is designed for the initial single-node deployment with a bounded Go worker pool and PostgreSQL-backed job persistence.

## 2. Job types

The initial job registry SHOULD support:

| Job type | Purpose | Randomness |
|---|---|---|
| `MODEL_VALIDATION` | Validate a draft snapshot and engine compatibility | None, unless a check explicitly requires samples |
| `EXACT_ANALYSIS` | Enumerate or solve a supported model state space | None |
| `PAYOUT_CALIBRATION` | Calculate a candidate fixed payout scale | None, unless a declared approximate method is explicitly selected |
| `MONTE_CARLO_SIMULATION` | Sample paid rounds and aggregate statistical metrics | Deterministic seeded RNG |
| `REPORT_EXPORT` | Produce a portable report artifact | None |

A job type must have a versioned input schema and output/report schema.

## 3. Job submission

A submitted job MUST capture an immutable input snapshot. It MUST NOT reference a mutable draft as its live input.

Required job metadata:

- job ID;
- job type and job schema version;
- requester/owner reference where identity is enabled;
- immutable model version or snapshot hash;
- engine capability/build requirements;
- parameters and validation policy;
- requested priority within an allowed range;
- creation timestamp;
- idempotency key for duplicate submission protection.

The API MUST reject jobs that exceed configured resource limits before they enter the queue.

## 4. Job states

A job follows this lifecycle:

```text
QUEUED -> CLAIMED -> RUNNING -> SUCCEEDED
                      |  |  |
                      |  |  +-> FAILED
                      |  +----> CANCELLATION_REQUESTED -> CANCELLED
                      +-------> RETRY_WAIT -> QUEUED
```

Terminal states are `SUCCEEDED`, `FAILED`, and `CANCELLED`.

A job record MUST expose its state, progress, timestamps, attempt count, and terminal result/report reference where applicable.

## 5. Worker-pool model

The initial deployment uses a bounded worker pool inside the Go application deployment. A worker executes one bounded unit of work at a time.

Requirements:

- concurrency is explicitly configured;
- queued work is bounded by count and/or estimated resource cost;
- each job has CPU/time and memory budgets;
- a large simulation is divided into deterministic trial ranges or work units;
- workers MUST honor cancellation and context deadlines at safe checkpoints;
- one heavy job MUST NOT starve all interactive game requests;
- worker capacity and interactive request capacity MUST be budgeted separately;
- a worker failure MUST NOT corrupt the model snapshot or partially publish a report as complete.

The initial design does not require Kafka, RabbitMQ, NATS, Redis, Kubernetes, or a distributed worker cluster.

## 6. Durable queue and restart behavior

PostgreSQL is the durable source of truth for job state. An in-memory channel may be used for local dispatch, but it MUST NOT be the only record that a job exists.

When the application restarts:

- queued jobs remain queued;
- expired worker leases can be reclaimed;
- running jobs resume from the last safe checkpoint if the job type supports checkpointing;
- otherwise the job is restarted from its deterministic inputs;
- completed jobs remain completed and MUST NOT be executed again as a new logical job.

A job lease must have an owner/worker token and expiry. A stale worker MUST NOT commit results after losing its lease.

## 7. Monte Carlo execution contract

### 7.1 Unit of trial

One Monte Carlo trial is one paid round: one paid base spin plus all feature spins triggered by it.

The trial result includes:

- paid stake;
- total payout;
- payout components;
- base-spin hit and paid-round hit indicators;
- feature trigger and feature-spin counts;
- relevant tail-event counters.

Free Spins MUST NOT be counted as separate paid trials or add paid stake to the denominator.

### 7.2 Deterministic trial identity

Every trial has a stable zero-based trial index within the experiment. Random draws are derived from the experiment seed and trial coordinates using the versioned deterministic RNG contract.

A trial MUST produce the same result regardless of the worker that executes it or the order in which work units complete.

### 7.3 Chunking

Work is partitioned into disjoint trial-index ranges. No trial index may be omitted or counted twice.

The aggregate result is calculated from sufficient statistics, not by averaging per-chunk percentages. At minimum, aggregate:

- number of completed paid rounds;
- total paid stake;
- total payout;
- payout-component totals;
- sum and sum of squares of the defined return variable where applicable;
- win/bonus/tail event counters;
- histogram or mergeable quantile-summary state where configured.

The aggregation algorithm and any approximate quantile algorithm MUST be versioned.

### 7.4 Progress

Progress SHOULD be expressed as completed trials divided by requested trials. For exact analysis, progress may be expressed as completed states or partitions. Progress is advisory and MUST NOT be used as evidence that a metric is statistically converged.

## 8. Exact-analysis execution

Exact analysis may enumerate all finite base states, derive expected values, or solve a finite-state feature process.

Before execution, the engine MUST estimate the state-space size and reject or request explicit confirmation for jobs that exceed configured limits.

Exact jobs must report:

- total theoretical state count;
- states evaluated;
- probability weighting method;
- exact metrics supported;
- unsupported metrics/features;
- arithmetic precision/resource-limit status.

A partially evaluated state space MUST NOT be labelled exact.

## 9. Cancellation and timeouts

Cancellation is cooperative. A cancellation request changes the job state and is observed at safe work boundaries.

- Completed and committed checkpoints may be retained.
- An incomplete result MUST NOT be exposed as a successful report.
- Cancelled jobs retain metadata and partial diagnostic information but are marked non-authoritative.
- A cancellation racing with completion must resolve to one terminal state under a transaction/compare-and-set rule.

## 10. Retry policy

Retry only transient infrastructure failures or explicitly retryable worker failures. Invalid model definitions, unsupported features, resource-limit violations, and deterministic mathematical errors are not retryable by default.

A retry MUST preserve the same immutable input and deterministic RNG parameters. If an algorithm version changes, that is a new job, not a transparent retry.

## 11. Result storage

A completed job produces an immutable result/report record containing:

- job and experiment IDs;
- source model snapshot/version and hash;
- engine and algorithm versions;
- input parameters;
- completion state and timestamps;
- aggregate metrics;
- uncertainty and evidence metadata;
- warnings and limitations;
- optional export-artifact reference.

Large raw trial data SHOULD NOT be stored by default. The system SHOULD store aggregates and optionally a bounded sample of detailed trial outcomes when requested for diagnostics.

## 12. Resource policy

The application must enforce limits for:

- maximum trial count per job;
- maximum exact state count;
- maximum queued jobs per owner;
- maximum concurrent jobs;
- maximum job runtime;
- maximum memory estimate;
- maximum report/artifact size;
- maximum model complexity (reel length, paylines, ways, bonus states).

The limits are operational configuration and must be observable. Exceeding a limit returns a clear error with the violated limit; it must not silently reduce the requested sample size.

## 13. Acceptance criteria

- [ ] Jobs use immutable model snapshots.
- [ ] Job states and terminal transitions are explicit.
- [ ] PostgreSQL remains the durable job source of truth.
- [ ] Worker count and resource consumption are bounded.
- [ ] Trials are assigned stable indices and are reproducible across workers.
- [ ] No chunk is omitted or double-counted.
- [ ] Statistics are aggregated from sufficient statistics.
- [ ] Free Spins remain within one paid-round trial.
- [ ] Cancellation and restart behavior are deterministic and tested.
- [ ] Partial work is never presented as a completed authoritative report.
