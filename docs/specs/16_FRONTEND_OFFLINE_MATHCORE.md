---
document_id: SLOT-LAB-FRONTEND-OFFLINE-MATHCORE
document_version: 1.0.0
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
- what UI surfaces exist in offline mode;
- where the TypeScript code lives.

## 2. Authority hierarchy

| Context | Outcome authority | Persistence |
|---|---|---|
| Server reachable | Go `backend/internal/mathcore` via HTTP emulator API | Server session + ledger |
| Server unreachable (offline) | TypeScript `frontend/src/mathcore` via `LocalEmulator` | In-memory only (lost on reload) |

Rules:

1. When the API is reachable, the server remains the sole authoritative evaluator for published/preview sessions (ADR-006).
2. Offline evaluation is a **best-effort local mirror** for lab continuity. It is non-authoritative relative to the server and MUST NOT be presented as a durable ledger, analysis report, or publication result.
3. The TypeScript mirror MUST follow the same mathematical fixtures as Go for the supported profiles (exact rationals, reference strips, paylines/ways, Scatter/Free Spins). Drift vs Go is a defect.
4. Exact analysis, Monte Carlo, authoring validation, and publication remain **Go-only**. The TS package is play-path only (spin / paid round).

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

3×3, custom drafts, preview snapshots, and exact analysis are **out of scope** for the TS mirror.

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
  connectivity.ts               # GET /api/v1/catalog probe
  localEmulator.ts              # in-memory session/spin/history
  OfflineContext.tsx            # React provider: offline flag + emulator

frontend/src/play/PlayPage.tsx  # online API or LocalEmulator spin path
frontend/src/App.tsx            # offline: only /play/*; redirect others
```

Pixi presentation (`frontend/src/play/engine/*`) consumes `Presentation` / `RoundData` shapes from `presentation.ts`. It MUST NOT implement payout rules.

## 5. Offline shell UX (normative product behavior)

When the connectivity probe fails:

1. The SPA enters **emulator-only** mode.
2. Routes `/builder/*`, `/lab/*`, and any non-play path redirect to `/play/`.
3. `ModelBuilder` is not mounted.
4. Play header hides Constructor / Math Lab links and the lab gate-token field.
5. Catalog shows only the two local 3×5 profiles (labels marked offline).
6. Copy states that outcomes are computed by the local 3×5 model.
7. Session kind is `OFFLINE`. History/ledger exist only in memory for that tab session.

When the probe succeeds, behavior is unchanged from the server-authoritative emulator (full nav, builder, lab token, API spins).

Mid-session silent switching between online and offline for the same session ID is forbidden. An online spin failure keeps the existing rollback UX; it does not invent a local outcome for a server session.

## 6. Connectivity probe

- Probe: `GET /api/v1/catalog` with a short abort timeout (~2.5s).
- Reachable if the response is OK **or** HTTP 401/403 (gate token required still means the server exists).
- Network error / abort → offline.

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
