-- Content hashes identify mathematical content; multiple snapshot rows may share a hash
-- (re-snapshot / identical drafts). Drop the global unique constraint.
DROP INDEX IF EXISTS snapshots_content_hash_uidx;
CREATE INDEX IF NOT EXISTS snapshots_content_hash_idx ON snapshots(content_hash);
