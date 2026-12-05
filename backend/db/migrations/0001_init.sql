-- SLOT LAB PostgreSQL schema skeleton (Phase 2B).
-- Runtime adapter (pgx/sqlc/goose) is wired when dependency installs are enabled.
-- In-memory adapters remain the default for local MVP.

CREATE TABLE IF NOT EXISTS math_models (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS drafts (
    id           TEXT PRIMARY KEY,
    model_id     TEXT NOT NULL REFERENCES math_models(id),
    name         TEXT NOT NULL,
    revision     BIGINT NOT NULL,
    definition   JSONB NOT NULL,
    source_ref   TEXT NOT NULL DEFAULT '',
    updated_at   TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS snapshots (
    id            TEXT PRIMARY KEY,
    draft_id      TEXT NOT NULL REFERENCES drafts(id),
    model_id      TEXT NOT NULL REFERENCES math_models(id),
    revision      BIGINT NOT NULL,
    definition    JSONB NOT NULL,
    content_hash  TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS snapshots_content_hash_uidx ON snapshots(content_hash);

CREATE TABLE IF NOT EXISTS validation_reports (
    id            TEXT PRIMARY KEY,
    snapshot_id   TEXT NOT NULL REFERENCES snapshots(id),
    content_hash  TEXT NOT NULL,
    status        TEXT NOT NULL,
    messages      JSONB NOT NULL,
    engine_build  TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS model_versions (
    id            TEXT PRIMARY KEY,
    model_id      TEXT NOT NULL REFERENCES math_models(id),
    snapshot_id   TEXT NOT NULL REFERENCES snapshots(id),
    content_hash  TEXT NOT NULL,
    label         TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS publications (
    id          TEXT PRIMARY KEY,
    version_id  TEXT NOT NULL REFERENCES model_versions(id),
    model_id    TEXT NOT NULL REFERENCES math_models(id),
    status      TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS analysis_reports (
    id             TEXT PRIMARY KEY,
    snapshot_id    TEXT NOT NULL REFERENCES snapshots(id),
    model_id       TEXT NOT NULL REFERENCES math_models(id),
    draft_id       TEXT NOT NULL,
    content_hash   TEXT NOT NULL,
    engine_build   TEXT NOT NULL,
    algorithm      TEXT NOT NULL,
    evidence_class TEXT NOT NULL,
    assumptions    JSONB NOT NULL,
    metrics_json   JSONB NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS simulation_jobs (
    id                TEXT PRIMARY KEY,
    version_id        TEXT NOT NULL,
    seed              BIGINT NOT NULL,
    start_index       BIGINT NOT NULL,
    trial_count       BIGINT NOT NULL,
    completed_trials  BIGINT NOT NULL DEFAULT 0,
    last_checkpoint   BIGINT NOT NULL DEFAULT 0,
    worker_id         TEXT NOT NULL DEFAULT '',
    lease_until       TIMESTAMPTZ,
    status            TEXT NOT NULL,
    error             TEXT NOT NULL DEFAULT '',
    algorithm_id      TEXT NOT NULL,
    mean_return_x     TEXT NOT NULL DEFAULT '',
    hit_rate          TEXT NOT NULL DEFAULT '',
    hit_count         BIGINT NOT NULL DEFAULT 0,
    total_stake_sum   TEXT NOT NULL DEFAULT '',
    total_pay_sum     TEXT NOT NULL DEFAULT '',
    created_at        TIMESTAMPTZ NOT NULL,
    updated_at        TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS simulation_jobs_status_idx ON simulation_jobs(status);
