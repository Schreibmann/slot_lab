# SLOT LAB frontend

React + TypeScript + Vite SPA for the graphical emulator (`/play/`) and Model Builder (`/builder/`). Built assets in `dist/` are served by the Go process.

## Commands

```bash
npm run dev      # Vite on :5173, proxies /api → :8080
npm test         # vitest
npm run build    # tsc -b && vite build → dist/
npm run lint     # oxlint
```

Do not add packages unless the operator explicitly allows installs.

## Layout (agent map)

| Path | Role |
|---|---|
| `src/mathcore/` | TypeScript play-path math mirror (exact bigint rationals, reference 3×5 strips/evaluators) |
| `src/play/` | PixiJS emulator page, presentation parsers, HUD/controls |
| `src/play/offline/` | API probe, `LocalEmulator`, `OfflineProvider` |
| `src/play/engine/` | Pixi stage/reels/FX — presentation only, no payouts |
| `src/ModelBuilder.tsx`, `src/builder/` | Visual RU model builder |
| `src/api.ts` | HTTP JSON + lab gate token |

Normative offline behavior: [`docs/specs/16_FRONTEND_OFFLINE_MATHCORE.md`](../docs/specs/16_FRONTEND_OFFLINE_MATHCORE.md). ADR-024 in the architecture decision log.

## Online vs offline

1. On boot, probe `GET /api/v1/catalog`.
2. **Online:** spins via `POST /api/v1/sessions/{id}/spins`; full nav to Builder / Math Lab.
3. **Offline:** only `/play`; local catalog `ref-3x5-paylines-v1` / `ref-3x5-allways-v1`; spins via `LocalEmulator` → `mathcore.playPaidRound`.

Go `backend/internal/mathcore` remains authoritative for server sessions, analysis, and publication.

## Vercel

Production deploys run from GitHub Actions on push to `main` (frontend paths only). Config: `vercel.json`. Setup and secrets: [`docs/specs/17_FRONTEND_VERCEL_DEPLOY.md`](../docs/specs/17_FRONTEND_VERCEL_DEPLOY.md).

On Vercel the API is absent, so the app runs in offline emulator mode.
