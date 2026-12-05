# PostgreSQL schema skeleton

SQL under `migrations/` defines the Phase 2B persistence shape for Math Lab + simulation jobs.

## Status

- **Applied runtime:** not wired. Local MVP still uses in-memory adapters (`adapt/memory`).
- **Dependency installs:** goose / pgx / sqlc remain deferred until an explicit install pass.
- **Purpose of this folder:** keep DDL reviewable and aligned with domain entities before the DB adapter lands.

## Apply manually (optional)

When a PostgreSQL instance is available:

```bash
psql "$DATABASE_URL" -f migrations/0001_init.sql
```

Do not point production traffic at this schema until the Go adapter, migrations tooling, and restore drills are implemented.
