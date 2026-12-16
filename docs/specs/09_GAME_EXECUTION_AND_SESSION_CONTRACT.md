---
document_id: SLOT-LAB-GAME-EXECUTION-AND-SESSION-CONTRACT
document_version: 1.2.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: emulator-runtime
---

# Game Execution and Session Contract

## 1. Purpose

This document defines the authoritative server-side lifecycle for virtual game sessions, paid rounds, physical spins, feature sequences, and virtual-credit accounting.

Offline browser-only sessions (no reachable lab API) are defined in Section 12 and in `16_FRONTEND_OFFLINE_MATHCORE.md`. They are not a substitute for the server lifecycle below.

## 2. Session model

A Game Session is a persistent emulator context pinned to exactly one immutable Model Version or, for an explicitly marked preview, one immutable Model Snapshot.

A standard session MUST record:

- session ID;
- selected Model Version ID;
- model-definition hash;
- engine compatibility/build reference;
- session status;
- virtual balance/account reference;
- stake-policy context;
- creation and last-activity timestamps.

A standard session MUST NOT change its pinned model version after creation. Switching model versions creates a new session.

A preview session is explicitly marked `PREVIEW` and references an immutable unpublished snapshot. It is kept separate from the ordinary published-model catalog and from standard-session reporting.

Session creation MUST initialize the session's virtual balance through exactly one immutable `SESSION_INITIAL_VC_GRANT` ledger entry. Session creation, the initial grant, the initial balance projection, and the idempotency record MUST be committed atomically. The grant amount is supplied by a platform-managed, versioned, non-monetary Demo Session Policy and is recorded explicitly with the policy identifier/version; the client cannot choose or increase it. Each session receives its own isolated demo allowance. Creating a new session may start a new demo allowance, but balances cannot be transferred between sessions. The grant is not a deposit, purchase, payment, or monetary balance top-up. A failed session-creation transaction MUST leave neither a session nor a grant.

## 3. Session states

Recommended states:

- `ACTIVE` — a new paid round may begin;
- `ROUND_IN_PROGRESS` — a paid round is awaiting completion, including feature spins;
- `PAUSED` — user-visible pause where resumption is allowed;
- `CLOSED` — no further commands are accepted;
- `EXPIRED` — session closed by retention/inactivity policy.

State transitions MUST be enforced by the server, not inferred from client UI state.

## 4. Paid-round model

A paid Game Round consists of:

1. one paid base spin;
2. zero or more bonus/Free Spins triggered by that base spin;
3. final aggregation and settlement.

One paid round consumes one paid stake. Feature spins do not consume additional stake unless a future model explicitly introduces a separately specified paid feature (not in current scope).

The server MUST NOT allow another paid round to start while the current round remains unresolved.

## 5. Round lifecycle

Conceptual flow:

```text
READY
  -> STAKE_ACCEPTED
  -> BASE_SPIN_EXECUTED
  -> [BONUS_PENDING -> BONUS_SPIN_EXECUTED]*
  -> ROUND_SETTLED
  -> READY
```

Failure/recovery states include:

- `REJECTED` — the command is rejected before stake commitment;
- `RECOVERY_REQUIRED` — an operational interruption requires deterministic recovery;
- `VOIDED` — the round is voided before any official Spin Outcome is committed, with a separate compensating stake-reversal ledger entry.

A round MUST NOT be voided after an official Spin Outcome has been committed. In that case, the server must resume from persisted outcome evidence and complete settlement. The exact number of bonus spins and the next allowed action are derived from the pinned model and persisted round state.

## 6. Stake and virtual balance accounting

The emulator uses virtual credits only (`VC`). They have no monetary value and cannot be purchased, transferred, redeemed, or withdrawn.

The account ledger is the authoritative accounting history. A cached current balance may be maintained for efficient reads, but it MUST reconcile to immutable ledger entries. The initial session allowance is represented by one `SESSION_INITIAL_VC_GRANT` credit entry, not by an unledgered starting-balance field.

Recommended accounting flow:

1. Validate session state, model version, stake limits, and available balance.
2. In one database transaction, create the paid round, post the stake debit, update the cached balance, and persist the idempotency record.
3. Execute and persist the base-spin outcome.
4. Execute and persist any triggered feature spins, preserving the round's pinned model version and originating stake basis.
5. At round completion, post one aggregate payout credit and update the cached balance in one transaction.
6. Mark the round settled and return the final balance and complete round result.

The exact-rational amount and ledger-posting/quantization policy is defined by the Mathematical Core and persistence contracts. No per-line or per-way rounding is allowed before payout aggregation. Ledger entries are append-only; a reversal is a new compensating record, never deletion of the original stake debit.

If the product later chooses to credit partial feature payouts before round completion, that is a material accounting design change requiring a separate specification. The initial contract settles the aggregate payout at round completion.

## 7. Command idempotency

Every state-changing client command MUST carry an idempotency key scoped to the session and command type.

For duplicate submissions with the same key:

- the server MUST return the original command result or its current processing state;
- the server MUST NOT consume another stake;
- the server MUST NOT execute another spin;
- the server MUST NOT duplicate payout ledger entries.

A request with the same key and materially different payload MUST be rejected as an idempotency conflict.

## 8. Concurrency control

Only one state-changing round command may advance a given session at a time in the initial design.

The server MUST use a concurrency-control mechanism such as optimistic version checks or transactional row locking. Two concurrent requests MUST NOT both pass the same session revision and create different outcomes for the same logical next spin.

A stale client revision MUST receive a conflict response containing enough current session state to refresh safely.

## 9. Outcome persistence and audit evidence

Each physical spin outcome must persist:

- stop indices or other selected probability-source evidence;
- visible grid;
- all standard and Scatter evaluation details;
- feature-state transition;
- exact payout breakdown;
- model version and definition hash;
- engine version;
- physical spin index within the paid round.

The server MUST persist the authoritative result before reporting the command as complete.

## 10. Disconnects and recovery

A browser disconnect MUST NOT abandon or reset a server-side paid round.

On reconnection, the client queries the session and receives:

- current session status;
- active round ID and state, if any;
- already persisted spin outcomes;
- remaining feature spins or pending action;
- current committed virtual balance;
- pending payout information, if the round is not yet settled.

If the application process restarts, persisted round state is recovered. A completed outcome MUST NOT be regenerated with new random values. A pending physical spin may be retried only if its idempotent command record proves that no result was committed. If recovery permanently fails before any official Spin Outcome is committed, the round may be voided and its stake reversed through an immutable compensating ledger entry. Once any Spin Outcome has been committed, the round must be resumed from persisted evidence and settled; silently voiding or discarding committed outcomes is prohibited.

## 11. Replays

Replaying a session or round is read-only. It uses persisted outcome evidence and the pinned model version. A replay MUST NOT change balances, session state, or original history.

## 12. Offline local sessions

When the browser cannot reach the lab HTTP API, the React client MAY open an **offline local session** evaluated by `frontend/src/mathcore` (ADR-024).

Offline local sessions:

- use session kind `OFFLINE` and the local catalog (builtin 3×5 profiles plus locally published demo versions);
- keep balance, rounds, and ledger in browser memory only (not durable across reloads or devices);
- MUST be clearly labeled in the UI as local/offline evaluation;
- MUST NOT be mixed into a server session mid-flight (no silent switch of authority for the same session ID);
- MAY expose the local Model Builder while offline; MUST NOT expose Math Lab UI while offline.

Offline local sessions are outside the durable server ledger and recovery rules in Sections 8–11. Full normative detail: `16_FRONTEND_OFFLINE_MATHCORE.md`.

## 13. Session history

The emulator SHOULD provide chronological round history and detailed views containing stake, payouts, net result, selected model/version, bonus sequence, and stop/grid evidence as permitted by the UI policy.

History is immutable once a round is settled. Corrections, if ever required for a software defect, are separate append-only correction records with a reason and engine/version provenance; original records are not silently rewritten.

## 14. Acceptance criteria

- [ ] A standard session is pinned to one published immutable version.
- [ ] Preview sessions are explicitly distinct.
- [ ] A paid round includes its feature spins.
- [ ] Only one unresolved paid round exists per session.
- [ ] Stake debit and round creation are atomic.
- [ ] Aggregate payout credit is posted exactly once at round completion.
- [ ] A round may be voided only before any official Spin Outcome is committed, with an immutable stake-reversal entry.
- [ ] A round with a committed outcome is resumed and settled, never silently discarded.
- [ ] Duplicate commands do not duplicate outcomes or ledger entries.
- [ ] Concurrent commands cannot advance one session twice.
- [ ] Reconnection and restart recover persisted round state.
- [ ] Replays are read-only.
- [ ] Offline local sessions are labeled, in-memory, 3×5-only, and hide Builder/Lab UI.
