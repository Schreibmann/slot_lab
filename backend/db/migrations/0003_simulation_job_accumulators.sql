-- Exact rational accumulators + checkpoint interval for durable resume.
ALTER TABLE simulation_jobs
    ADD COLUMN IF NOT EXISTS accum_sum_x TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS accum_stake TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS accum_pay TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS checkpoint_every BIGINT NOT NULL DEFAULT 1000;
