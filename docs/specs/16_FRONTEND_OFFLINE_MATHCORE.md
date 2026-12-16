---
document_id: SLOT-LAB-FRONTEND-OFFLINE-MATHCORE
document_version: 1.1.0
project: SLOT-LAB
language: en
status: implemented
normative: true
scope: offline-emulator-client-math
related_documents:
  - 05_MATHEMATICAL_CORE_CONTRACT.md
  - 09_GAME_EXECUTION_AND_SESSION_CONTRACT.md
  - 15_ARCHITECTURE_DECISION_LOG.md
  - models/COMMON_MATHEMATICAL_RULES.md
  - models/MODEL_3X5_THREE_REELS_FIVE_ROWS.md
---

# Frontend Offline Mathcore and Emulator Shell

## 1. Purpose

This document records the **implemented** TypeScript play-path mathematical mirror and the offline emulator behavior used when the lab HTTP API is unreachable.

Agents working on the frontend MUST treat this document, together with the Go `internal/mathcore` package and the model fixtures under `docs/specs/models/`, as the current source of truth for:

- where outcomes are computed online vs offline;
- which profiles the browser may evaluate locally;
- what UI surfaces exist in offline mode (`/play` and local `/builder`);
- where the TypeScript code lives.

## 2. Authority hierarchy

| Context | Outcome authority | Persistence |
|---|---|---|
| Server reachable | Go `backend/internal/mathcore` via HTTP emulator API | Server session + ledger |
| Server unreachable (offline) | TypeScript `frontend/src/mathcore` via `LocalEmulator` | Play sessions in-memory (lost on reload). Builder drafts in versioned `localStorage` `slotlab.builder.v1` |

Rules:

1. When the API is reachable, the server remains the sole authoritative evaluator for published/preview sessions (ADR-006).
2. Offline evaluation is a **best-effort local mirror** for lab continuity. It is non-authoritative relative to the server and MUST NOT be presented as a durable ledger, analysis report, or publication result.
3. The TypeScript mirror MUST follow the same mathematical fixtures as Go for the supported profiles (exact rationals, reference strips, paylines/ways, Scatter/Free Spins). Drift vs Go is a defect.
4. Exact analysis remains **Go-only**. Offline exact analysis MUST be shown as `UNAVAILABLE`. Offline Monte Carlo MAY run in a Web Worker over the existing 3×5 play-path; it is empirical evidence, not exact analysis. Local builder validation/compile/publication is a non-authoritative demo lifecycle and MUST be labeled local/demo. The TS package is play-path only (spin / paid round).

## 3. Supported offline profiles

Only the reference 3×5 profiles are implemented in TypeScript:

| Version ID (catalog) | Profile ID | Mode |
|---|---|---|
| `ref-3x5-paylines-v1` | `slot-lab-3x5-paylines-25-v1` | `PAYLINES` (25 lines) |
| `ref-3x5-allways-v1` | `slot-lab-3x5-all-ways-125-v1` | `ALL_WAYS` (125 ways) |

Shared constants match the model specs:

- geometry `3×5`, strip length 100, Mulberry32 seed `2`, reference SHA-256 strip checksums;
- payout scale `26706518965135917 / 10000000000000000`;
- stake: 25 VC total (1 per line, or 25 total / 125 ways);
- initial offline grant: 10 000 VC (same demo amount as the server default).

3×3 play and 3×3 preview remain **out of scope** for the TS mirror: capability `UNAVAILABLE`. Custom 3×5 graphs MAY compile locally and, if they produce a valid 3×5 definition, MAY be played by `LocalEmulator` after local demo publication. Exact analysis remains out of scope for the TS mirror.

## 4. Package map (agents)

```text
frontend/src/mathcore/          # pure TS play-path math (no React, no Pixi)
  rat.ts                        # bigint rational (mirrors math/big.Rat)
  symbol.ts, mulberry32.ts, strips.ts
  geometry.ts, paylines.ts, allways.ts, match.ts
  rules.ts, scatter.ts, features.ts
  spin.ts, round.ts, rng.ts     # CSPRNG rejection sampling for stops
  profiles.ts                   # builtin 3×5 profiles + stake helpers
  mathcore.test.ts              # strip checksums, FS round, spin invariants

frontend/src/play/offline/
  connectivity.ts               # GET /api/health probe
  localEmulator.ts              # in-memory session/spin/history
  OfflineContext.tsx            # React provider: offline flag + emulator

frontend/src/builder/           # React Flow authoring; offline adapters + local draft store
frontend/src/play/PlayPage.tsx  # online API or LocalEmulator spin path
frontend/src/App.tsx            # offline: /play/* and /builder/*; Math Lab hidden
```

Pixi presentation (`frontend/src/play/engine/*`) consumes `Presentation` / `RoundData` shapes from `presentation.ts`. It MUST NOT implement payout rules.

## 5. Offline shell UX (normative product behavior)

When the connectivity probe fails:

1. The SPA stays in local/offline mode using the existing `OfflineProvider` probe. There is no second mode switch.
2. Routes `/play/*` and `/builder/*` remain available. `/lab/*` and other unknown paths still fall through to `/play/`.
3. Graph Model Builder mounts locally: edit graph, compile/validate, save/load drafts, local demo publish.
4. Play header keeps Constructor; Math Lab links and the lab gate-token field are hidden.
5. Catalog shows the two local 3×5 profiles plus locally published demo versions and unpublished local previews. Local entries MUST be labeled local/demo.
6. Copy states that outcomes are computed by the local 3×5 model.
7. Session kind is `OFFLINE` (or `PREVIEW` for local unpublished snapshots). History/ledger exist only in memory for that tab session. Editing a draft MUST NOT mutate an already created session.
8. Offline exact analysis is `UNAVAILABLE`. Offline 3×3 preview/play is `UNAVAILABLE`.

When the probe succeeds, behavior is unchanged from the server-authoritative emulator (full nav, builder, lab token, API spins). API errors MUST NOT silently switch the client to offline or create a hidden local copy.

Mid-session silent switching between online and offline for the same session ID is forbidden. An online spin failure keeps the existing rollback UX; it does not invent a local outcome for a server session.

## 6. Connectivity probe

- Probe: `GET /api/health` with a short abort timeout (~2.5s).
- Reachable if the response is OK and JSON `status` is `ok`.
- Network error / abort / non-OK → offline.

## 7. Parity and testing expectations

Minimum gates for the TS mirror:

- reference strip SHA-256 checksums equal the COMMON mathematical rules;
- canonical 25 paylines unique and exact;
- `SpinPayout = StandardTotal + ScatterAward`;
- Free Spin multiplies standard awards only; Scatter awards are not multiplied; no FS retrigger;
- `PlayPaidRound` length equals `1 + freeSpinsGrant`.

Go remains the release gate for exhaustive 1e6 scatter/RTP enumeration. TS tests are unit/smoke parity, not a substitute for `ExactAnalyze3x5`.

## 8. Mobile and performance notes (play UI)

Implemented alongside the offline path (non-mathematical):

- responsive `computeLayout` by viewport width; safe-area padding; collapsible stats on narrow screens;
- Pixi: lower DPR cap on narrow viewports, BlurFilter quality 2, blur disabled under turbo/reduced motion, throttled resize, ticker paused while the document is hidden.

## 9. Status

Implemented on branch/work stream `feat/ts-mathcore-offline-play`. Authoritative mathematical fixtures remain the model docs under `docs/specs/models/`. Go `internal/mathcore` remains the server kernel.
