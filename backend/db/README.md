# PostgreSQL schema skeleton

SQL under `migrations/` defines the Phase 2B persistence shape for Math Lab, simulation jobs, and emulator sessions.

## Status

- **Applied runtime:** not wired. Local MVP uses in-memory authoring/emulator adapters plus a **file-backed** simulation job store (`-data-dir`).
- **Dependency installs:** goose / pgx / sqlc remain deferred until an explicit install pass.
- **Purpose of this folder:** keep DDL reviewable and aligned with domain entities before the DB adapter lands.

| File | Scope |
|---|---|
| `0001_init.sql` | Authoring + analysis reports + simulation_jobs |
| `0002_emulator.sql` | Game sessions, VC ledger, rounds, idempotency |

## Apply manually (optional)

When a PostgreSQL instance is available:

```bash
psql "$DATABASE_URL" -f migrations/0001_init.sql
```

Do not point production traffic at this schema until the Go adapter, migrations tooling, and restore drills are implemented.
