-- Explicit per-kid persona blocks (overrides the level default).
ALTER TABLE kids ADD COLUMN IF NOT EXISTS locked_personas TEXT[] NOT NULL DEFAULT '{}';
-- The independent referee's call on each kid turn.
ALTER TABLE turns ADD COLUMN IF NOT EXISTS referee_json JSONB;
