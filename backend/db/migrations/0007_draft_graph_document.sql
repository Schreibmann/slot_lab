ALTER TABLE drafts
    ADD COLUMN IF NOT EXISTS graph_document JSONB;
