CREATE TABLE IF NOT EXISTS kids (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('younger', 'older')),
  color TEXT NOT NULL DEFAULT '#4f7cff',
  daily_minutes_cap INTEGER NOT NULL DEFAULT 30,
  unlocked_personas TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  kid_ids INTEGER[] NOT NULL,
  persona TEXT NOT NULL,
  mode TEXT NOT NULL,
  topic_json JSONB NOT NULL,
  state_json JSONB NOT NULL DEFAULT '{}',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  summary_json JSONB,
  scores_json JSONB,
  flagged BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS sessions_started_idx ON sessions (started_at DESC);
CREATE INDEX IF NOT EXISTS sessions_kids_idx ON sessions USING GIN (kid_ids);

CREATE TABLE IF NOT EXISTS turns (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('kid', 'coach')),
  speaker_kid_id INTEGER REFERENCES kids(id) ON DELETE SET NULL,
  text TEXT NOT NULL,
  stage TEXT,
  stt_ms INTEGER,
  llm_first_token_ms INTEGER,
  tts_first_audio_ms INTEGER,
  safety_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS turns_session_idx ON turns (session_id, id);

CREATE TABLE IF NOT EXISTS content (
  id SERIAL PRIMARY KEY,
  key TEXT UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('topic', 'fallacy', 'headline')),
  level TEXT NOT NULL CHECK (level IN ('younger', 'older', 'all')),
  category TEXT NOT NULL,
  body_json JSONB NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('starter', 'parent', 'kid')),
  approved BOOLEAN NOT NULL DEFAULT true,
  suggested_by INTEGER REFERENCES kids(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
