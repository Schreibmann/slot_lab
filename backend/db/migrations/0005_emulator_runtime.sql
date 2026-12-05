-- Runtime fields required to restore emulator sessions after process restart.
ALTER TABLE game_sessions
    ADD COLUMN IF NOT EXISTS lines_json JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS strips_json JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS balance_exact TEXT NOT NULL DEFAULT '0',
    ADD COLUMN IF NOT EXISTS stake_exact TEXT NOT NULL DEFAULT '0',
    ADD COLUMN IF NOT EXISTS biggest_win_exact TEXT NOT NULL DEFAULT '0';
