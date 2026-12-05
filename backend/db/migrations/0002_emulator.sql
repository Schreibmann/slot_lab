-- Emulator session / ledger / round persistence skeleton (Phase 2B / 5).
-- Amounts are TEXT exact rationals (no binary float). Runtime adapter deferred.

CREATE TABLE IF NOT EXISTS game_sessions (
    id                   TEXT PRIMARY KEY,
    kind                 TEXT NOT NULL,
    model_version_id     TEXT NOT NULL DEFAULT '',
    snapshot_id          TEXT NOT NULL DEFAULT '',
    draft_id             TEXT NOT NULL DEFAULT '',
    draft_revision       BIGINT NOT NULL DEFAULT 0,
    model_id             TEXT NOT NULL DEFAULT '',
    definition_hash      TEXT NOT NULL,
    status               TEXT NOT NULL,
    balance              TEXT NOT NULL,
    stake_per_spin       TEXT NOT NULL,
    geometry_json        JSONB NOT NULL,
    mode                 TEXT NOT NULL,
    payout_scale         TEXT NOT NULL,
    round_count          BIGINT NOT NULL DEFAULT 0,
    biggest_win          TEXT NOT NULL DEFAULT '0',
    biggest_win_round_id TEXT NOT NULL DEFAULT '',
    created_at           TIMESTAMPTZ NOT NULL,
    updated_at           TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS game_sessions_status_idx ON game_sessions(status);

CREATE TABLE IF NOT EXISTS vc_ledger_entries (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL REFERENCES game_sessions(id),
    entry_type  TEXT NOT NULL,
    amount      TEXT NOT NULL,
    round_id    TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS vc_ledger_session_idx ON vc_ledger_entries(session_id, created_at);

CREATE TABLE IF NOT EXISTS game_rounds (
    id               TEXT PRIMARY KEY,
    session_id       TEXT NOT NULL REFERENCES game_sessions(id),
    round_index      BIGINT NOT NULL,
    idempotency_key  TEXT NOT NULL,
    paid_stake       TEXT NOT NULL,
    total_payout     TEXT NOT NULL,
    net_result       TEXT NOT NULL,
    balance_after    TEXT NOT NULL,
    outcome_json     JSONB NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL,
    UNIQUE (session_id, round_index),
    UNIQUE (session_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS idempotency_records (
    scope_key    TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    response_ref TEXT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (scope_key)
);
