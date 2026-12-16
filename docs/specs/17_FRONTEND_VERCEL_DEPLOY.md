---
document_id: SLOT-LAB-FRONTEND-VERCEL-DEPLOY
document_version: 1.0.0
project: SLOT-LAB
language: en
status: implemented
normative: false
scope: frontend-hosting
related_documents:
  - 16_FRONTEND_OFFLINE_MATHCORE.md
---

# Frontend deploy on Vercel (main branch)

## 1. Scope

Only the Vite/React client under `frontend/` is deployed to Vercel. The Go backend, PostgreSQL, and Math Lab API are **not** hosted on Vercel.

On Vercel, `/api` is unreachable, so the SPA uses the offline TypeScript 3×5 mathcore (`16_FRONTEND_OFFLINE_MATHCORE.md`) after the connectivity probe fails. That is expected for this hosting mode.

## 2. Repository artifacts

| Path | Role |
|---|---|
| `frontend/vercel.json` | Vite build settings, SPA rewrites for React Router |
| `.github/workflows/deploy-frontend-vercel.yml` | Deploy to Vercel production on push to `main` when `frontend/**` changes |

## 3. One-time Vercel project setup

1. Create a Vercel project linked to this GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework: Vite (auto). Build: `npm run build`. Output: `dist`.
4. Prefer **disabling Vercel Git auto-deploy** for Production if GitHub Actions owns production deploys (avoids double deploys). Preview deployments via Vercel Git remain optional.
5. Copy from the Vercel project / account:
   - **Token** → GitHub secret `VERCEL_TOKEN` ([vercel.com/account/tokens](https://vercel.com/account/tokens))
   - **Org / Team ID** → `VERCEL_ORG_ID`
   - **Project ID** → `VERCEL_PROJECT_ID`

Add the three secrets under the GitHub repo: **Settings → Secrets and variables → Actions**.

## 4. Trigger

- Branch: `main`
- Path filter: `frontend/**` or the workflow file itself
- Target: Vercel **production** (`--prod`)

Merging a PR that only touches `backend/` or `docs/` does not deploy.

## 5. Agent notes

- Do not add a second Vercel project for `backend/`.
- Do not put Go build steps in this workflow.
- Offline shell with `/play` and local `/builder` is the normal UX on the Vercel URL unless a separate API origin is later introduced (out of scope here). Math Lab remains unavailable without an API.
