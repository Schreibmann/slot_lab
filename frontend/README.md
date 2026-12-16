# SLOT LAB frontend

React + TypeScript + Vite SPA for the graphical emulator (`/play/`) and Model Builder (`/builder/`). Built assets in `dist/` are served by the Go process.

## Commands

```bash
npm run dev      # Vite on :5173, proxies /api → :8080
npm test         # vitest
npm run build    # tsc -b && vite build → dist/
npm run lint     # biome lint
npm run format   # biome format --write
npm run check    # biome check (lint + format)
```

IDE: install the recommended **Biome** extension (`biomejs.biome`). Workspace settings enable Biome diagnostics (errors/warnings in the editor) and format-on-save for files under `frontend/` (requires `biome.json`).

Do not add packages unless the operator explicitly allows installs.

## Layout (agent map)

| Path                                   | Role                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------ |
| `src/mathcore/`                        | TypeScript play-path math mirror (exact bigint rationals, reference 3×5 strips/evaluators) |
| `src/play/`                            | PixiJS emulator page, presentation parsers, HUD/controls                                   |
| `src/play/offline/`                    | API probe, `LocalEmulator`, `OfflineProvider`                                              |
| `src/play/engine/`                     | Pixi stage/reels/FX — presentation only, no payouts                                        |
| `src/ModelBuilder.tsx`, `src/builder/` | Graph RU model builder (`@xyflow/react`); graph compiles to `ModelDefinition`              |
| `src/builder/graph/`                   | Authoring document, ports, compiler, validator                                             |
| `src/builder/flow/`                    | React Flow canvas, palette, inspector, diagnostics                                         |
| `src/api.ts`                           | HTTP JSON + lab gate token                                                                 |

Normative offline behavior: [`docs/specs/16_FRONTEND_OFFLINE_MATHCORE.md`](../docs/specs/16_FRONTEND_OFFLINE_MATHCORE.md). ADR-024 in the architecture decision log.

## Online vs offline

1. On boot, probe `GET /api/v1/catalog`.
2. **Online:** spins via `POST /api/v1/sessions/{id}/spins`; full nav to Builder / Math Lab; drafts persist `graph_document` separately from the math hash.
3. **Offline:** `/play` and `/builder`; local catalog builtins plus locally published demo versions; exact analysis is `UNAVAILABLE`; 3×3 play/preview is `UNAVAILABLE`; spins via `LocalEmulator` → `mathcore.playPaidRound`.

Go `backend/internal/mathcore` remains authoritative for server sessions, analysis, and publication.

## Vercel

Production deploys run from GitHub Actions on push to `main` (frontend paths only). Config: `vercel.json`. Setup and secrets: [`docs/specs/17_FRONTEND_VERCEL_DEPLOY.md`](../docs/specs/17_FRONTEND_VERCEL_DEPLOY.md).

On Vercel the API is absent, so the app runs in offline emulator mode.
