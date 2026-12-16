# PostgreSQL schema skeleton

SQL under `migrations/` defines the Phase 2B persistence shape for Math Lab, simulation jobs, and emulator sessions.

## Status

- **Applied runtime:** `internal/adapt/postgres` (pgx pool) when `-database-url` / `DATABASE_URL` is set.
- **Fallback:** in-memory authoring + file job store under `-data-dir`.
- **Migrator:** embedded SQL via `postgres.Migrate` (no goose binary required). sqlc remains optional.

| File | Scope |
|---|---|
| `0000_schema_migrations.sql` | Migration bookkeeping |
| `0001_init.sql` | Authoring + analysis reports + simulation_jobs |
| `0002_emulator.sql` | Game sessions, VC ledger, rounds, idempotency |
| `0003_simulation_job_accumulators.sql` | Exact accumulators for job resume |
| `0005_emulator_runtime.sql` | Session strips/lines + exact balance fields |
| `0006_session_rules.sql` | Session rules JSON |
| `0007_draft_graph_document.sql` | Optional authoring graph on drafts (excluded from math hash) |

Local compose: `docker compose up -d` then  
`postgres://slotlab:slotlab@127.0.0.1:5433/slotlab?sslmode=disable`

## Apply manually (optional)

When a PostgreSQL instance is available:

```bash
psql "$DATABASE_URL" -f migrations/0001_init.sql
```

Do not point production traffic at this schema until the Go adapter, migrations tooling, and restore drills are implemented.
