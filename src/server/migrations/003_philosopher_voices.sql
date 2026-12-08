CREATE TABLE IF NOT EXISTS philosopher_voices (
  archetype TEXT PRIMARY KEY,
  voice_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
