import type { Db } from "./db.js";
import { STARTER_FALLACIES, type Fallacy } from "./coach/content/fallacies.js";
import { STARTER_HEADLINES } from "./coach/content/headlines.js";
import { STARTER_TOPICS } from "./coach/content/topics.js";
import type { DinnerScore, ModeId, SessionTopic } from "./coach/modes.js";
import type { Level, PersonaId } from "./coach/personas.js";

export interface Kid {
  id: number;
  name: string;
  level: Level;
  color: string;
  dailyMinutesCap: number;
  unlockedPersonas: string[];
  lockedPersonas: string[];
}

export interface SessionState {
  stageIndex: number;
  turnInStage: number;
  fallacyKeys?: string[];
  sides?: { kidId: number; side: string }[];
  kidTurnCounts?: Record<string, number>;
  lastSpeakerId?: number;
  timeUp?: boolean;
  /** Tug-of-war rope, -100..100. */
  rope?: number;
  /** Chosen coach voice (accent, gender, adult/teen) and the voice it resolved to. */
  voice?: { accent: string; gender: "female" | "male"; age: "adult" | "teen"; voiceId: string };
}

export interface SessionSummary {
  summary: string;
  strengths: string[];
  growth: string[];
  dinnerQuestion: string;
}

export interface SessionRow {
  id: number;
  kidIds: number[];
  persona: PersonaId;
  mode: ModeId;
  topic: SessionTopic;
  state: SessionState;
  startedAt: Date;
  endedAt: Date | null;
  summary: SessionSummary | null;
  scores: DinnerScore[] | null;
  flagged: boolean;
}

export interface TurnRow {
  id: number;
  sessionId: number;
  role: "kid" | "coach";
  speakerKidId: number | null;
  text: string;
  stage: string | null;
  sttMs: number | null;
  llmFirstTokenMs: number | null;
  ttsFirstAudioMs: number | null;
  safety: { flag: string; note: string } | null;
  referee: { pull: string; points: number; move: string; comment: string; rope: number; delta: number } | null;
  createdAt: Date;
}

export interface ContentRow {
  id: number;
  key: string | null;
  type: "topic" | "fallacy" | "headline";
  level: "younger" | "older" | "all";
  category: string;
  body: Record<string, unknown>;
  source: "starter" | "parent" | "kid";
  approved: boolean;
  suggestedBy: number | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const kidFrom = (r: any): Kid => ({
  id: r.id,
  name: r.name,
  level: r.level,
  color: r.color,
  dailyMinutesCap: r.daily_minutes_cap,
  unlockedPersonas: r.unlocked_personas ?? [],
  lockedPersonas: r.locked_personas ?? [],
});

const sessionFrom = (r: any): SessionRow => ({
  id: r.id,
  kidIds: r.kid_ids,
  persona: r.persona,
  mode: r.mode,
  topic: r.topic_json,
  state: r.state_json,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  summary: r.summary_json,
  scores: r.scores_json,
  flagged: r.flagged,
});

const turnFrom = (r: any): TurnRow => ({
  id: r.id,
  sessionId: r.session_id,
  role: r.role,
  speakerKidId: r.speaker_kid_id,
  text: r.text,
  stage: r.stage,
  sttMs: r.stt_ms,
  llmFirstTokenMs: r.llm_first_token_ms,
  ttsFirstAudioMs: r.tts_first_audio_ms,
  safety: r.safety_json,
  referee: r.referee_json ?? null,
  createdAt: r.created_at,
});

const contentFrom = (r: any): ContentRow => ({
  id: r.id,
  key: r.key,
  type: r.type,
  level: r.level,
  category: r.category,
  body: r.body_json,
  source: r.source,
  approved: r.approved,
  suggestedBy: r.suggested_by,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

export class Store {
  constructor(public readonly db: Db, public readonly timeZone = "America/Los_Angeles") {}

  // ---- kids ----
  async listKids(): Promise<Kid[]> {
    const { rows } = await this.db.query("SELECT * FROM kids ORDER BY id");
    return rows.map(kidFrom);
  }

  async getKids(ids: number[]): Promise<Kid[]> {
    const { rows } = await this.db.query("SELECT * FROM kids WHERE id = ANY($1::int[]) ORDER BY id", [ids]);
    const byId = new Map(rows.map((r) => [r.id as number, kidFrom(r)]));
    return ids.map((id) => byId.get(id)).filter((k): k is Kid => !!k);
  }

  async createKid(k: Omit<Kid, "id" | "lockedPersonas"> & { lockedPersonas?: string[] }): Promise<Kid> {
    const { rows } = await this.db.query(
      "INSERT INTO kids (name, level, color, daily_minutes_cap, unlocked_personas, locked_personas) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
      [k.name, k.level, k.color, k.dailyMinutesCap, k.unlockedPersonas, k.lockedPersonas ?? []],
    );
    return kidFrom(rows[0]);
  }

  async updateKid(id: number, k: Omit<Kid, "id" | "lockedPersonas"> & { lockedPersonas?: string[] }): Promise<Kid | null> {
    const { rows } = await this.db.query(
      "UPDATE kids SET name=$2, level=$3, color=$4, daily_minutes_cap=$5, unlocked_personas=$6, locked_personas=$7 WHERE id=$1 RETURNING *",
      [id, k.name, k.level, k.color, k.dailyMinutesCap, k.unlockedPersonas, k.lockedPersonas ?? []],
    );
    return rows[0] ? kidFrom(rows[0]) : null;
  }

  async deleteKid(id: number): Promise<void> {
    await this.db.query("DELETE FROM kids WHERE id=$1", [id]);
  }

  /** Minutes this kid has used today (in the app's time zone), counting open sessions up to now. */
  async minutesUsedToday(kidId: number, sessionMinutes: number): Promise<number> {
    const { rows } = await this.db.query(
      `SELECT COALESCE(SUM(LEAST(EXTRACT(EPOCH FROM (COALESCE(ended_at, now()) - started_at)) / 60, $3)), 0) AS mins
         FROM sessions
        WHERE $1 = ANY(kid_ids)
          AND (started_at AT TIME ZONE $2)::date = (now() AT TIME ZONE $2)::date`,
      [kidId, this.timeZone, sessionMinutes],
    );
    return Number(rows[0].mins);
  }

  // ---- sessions ----
  async createSession(s: {
    kidIds: number[];
    persona: PersonaId;
    mode: ModeId;
    topic: SessionTopic;
    state: SessionState;
  }): Promise<SessionRow> {
    const { rows } = await this.db.query(
      "INSERT INTO sessions (kid_ids, persona, mode, topic_json, state_json) VALUES ($1,$2,$3,$4,$5) RETURNING *",
      [s.kidIds, s.persona, s.mode, JSON.stringify(s.topic), JSON.stringify(s.state)],
    );
    return sessionFrom(rows[0]);
  }

  async getSession(id: number): Promise<SessionRow | null> {
    const { rows } = await this.db.query("SELECT * FROM sessions WHERE id=$1", [id]);
    return rows[0] ? sessionFrom(rows[0]) : null;
  }

  async updateSessionState(id: number, state: SessionState): Promise<void> {
    await this.db.query("UPDATE sessions SET state_json=$2 WHERE id=$1", [id, JSON.stringify(state)]);
  }

  async endSession(id: number): Promise<void> {
    await this.db.query("UPDATE sessions SET ended_at = COALESCE(ended_at, now()) WHERE id=$1", [id]);
  }

  async setSummary(id: number, summary: SessionSummary): Promise<void> {
    await this.db.query("UPDATE sessions SET summary_json=$2 WHERE id=$1", [id, JSON.stringify(summary)]);
  }

  async setScores(id: number, scores: DinnerScore[]): Promise<void> {
    await this.db.query("UPDATE sessions SET scores_json=$2 WHERE id=$1", [id, JSON.stringify(scores)]);
  }

  async flagSession(id: number): Promise<void> {
    await this.db.query("UPDATE sessions SET flagged=true WHERE id=$1", [id]);
  }

  async listSessions(opts: { kidId?: number; limit?: number } = {}): Promise<SessionRow[]> {
    const params: unknown[] = [opts.limit ?? 100];
    let where = "";
    if (opts.kidId) {
      params.push(opts.kidId);
      where = "WHERE $2 = ANY(kid_ids)";
    }
    const { rows } = await this.db.query(`SELECT * FROM sessions ${where} ORDER BY started_at DESC LIMIT $1`, params);
    return rows.map(sessionFrom);
  }

  async listSessionsForKid(kidId: number, limit = 10): Promise<SessionRow[]> {
    return this.listSessions({ kidId, limit });
  }

  // ---- turns ----
  async addTurn(t: {
    sessionId: number;
    role: "kid" | "coach";
    speakerKidId?: number | null;
    text: string;
    stage?: string;
    sttMs?: number | null;
    llmFirstTokenMs?: number | null;
    ttsFirstAudioMs?: number | null;
    safety?: { flag: string; note: string } | null;
  }): Promise<TurnRow> {
    const { rows } = await this.db.query(
      `INSERT INTO turns (session_id, role, speaker_kid_id, text, stage, stt_ms, llm_first_token_ms, tts_first_audio_ms, safety_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        t.sessionId,
        t.role,
        t.speakerKidId ?? null,
        t.text,
        t.stage ?? null,
        t.sttMs ?? null,
        t.llmFirstTokenMs ?? null,
        t.ttsFirstAudioMs ?? null,
        t.safety ? JSON.stringify(t.safety) : null,
      ],
    );
    return turnFrom(rows[0]);
  }

  async updateTurnSafety(turnId: number, safety: { flag: string; note: string }): Promise<void> {
    await this.db.query("UPDATE turns SET safety_json=$2 WHERE id=$1", [turnId, JSON.stringify(safety)]);
  }

  async updateTurnReferee(turnId: number, referee: unknown): Promise<void> {
    await this.db.query("UPDATE turns SET referee_json=$2 WHERE id=$1", [turnId, JSON.stringify(referee)]);
  }

  async setRope(sessionId: number, rope: number): Promise<void> {
    await this.db.query("UPDATE sessions SET state_json = jsonb_set(state_json, '{rope}', to_jsonb($2::int)) WHERE id=$1", [sessionId, rope]);
  }

  async listTurns(sessionId: number): Promise<TurnRow[]> {
    const { rows } = await this.db.query("SELECT * FROM turns WHERE session_id=$1 ORDER BY id", [sessionId]);
    return rows.map(turnFrom);
  }

  async latencyStats(days = 7): Promise<{ sttMs: number | null; llmMs: number | null; ttsMs: number | null; turns: number }> {
    const { rows } = await this.db.query(
      `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY stt_ms) FILTER (WHERE stt_ms IS NOT NULL) AS stt,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY llm_first_token_ms) FILTER (WHERE llm_first_token_ms IS NOT NULL) AS llm,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY tts_first_audio_ms) FILTER (WHERE tts_first_audio_ms IS NOT NULL) AS tts,
              COUNT(*) FILTER (WHERE role='coach') AS turns
         FROM turns WHERE created_at > now() - ($1 || ' days')::interval`,
      [String(days)],
    );
    const r = rows[0];
    const n = (v: unknown) => (v === null || v === undefined ? null : Math.round(Number(v)));
    return { sttMs: n(r.stt), llmMs: n(r.llm), ttsMs: n(r.tts), turns: Number(r.turns) };
  }

  // ---- content ----
  async seedStarterContent(): Promise<void> {
    const rows: { key: string; type: string; level: string; category: string; body: unknown }[] = [
      ...STARTER_TOPICS.map((t) => ({ key: t.key, type: "topic", level: t.level, category: t.category, body: { title: t.title, sides: t.sides } })),
      ...STARTER_FALLACIES.map((f) => ({ key: f.key, type: "fallacy", level: f.level, category: "Fallacy", body: f })),
      ...STARTER_HEADLINES.map((h) => ({ key: h.key, type: "headline", level: h.level, category: h.category, body: { text: h.text, source: h.source, notes: h.notes } })),
    ];
    for (const r of rows) {
      await this.db.query(
        `INSERT INTO content (key, type, level, category, body_json, source, approved)
         VALUES ($1,$2,$3,$4,$5,'starter',true)
         ON CONFLICT (key) DO UPDATE SET type=EXCLUDED.type, level=EXCLUDED.level, category=EXCLUDED.category, body_json=EXCLUDED.body_json`,
        [r.key, r.type, r.level, r.category, JSON.stringify(r.body)],
      );
    }
  }

  async listContent(opts: { type?: string; level?: Level; approved?: boolean } = {}): Promise<ContentRow[]> {
    const conds: string[] = [];
    const params: unknown[] = [];
    if (opts.type) {
      params.push(opts.type);
      conds.push(`type = $${params.length}`);
    }
    if (opts.level === "younger") conds.push("level IN ('all','younger')");
    if (opts.approved !== undefined) {
      params.push(opts.approved);
      conds.push(`approved = $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
    const { rows } = await this.db.query(`SELECT * FROM content ${where} ORDER BY category, id`, params);
    return rows.map(contentFrom);
  }

  async getContent(id: number): Promise<ContentRow | null> {
    const { rows } = await this.db.query("SELECT * FROM content WHERE id=$1", [id]);
    return rows[0] ? contentFrom(rows[0]) : null;
  }

  async addContent(c: {
    type: "topic" | "headline";
    level: "all" | "older";
    category: string;
    body: Record<string, unknown>;
    source: "parent" | "kid";
    approved: boolean;
    suggestedBy?: number | null;
  }): Promise<ContentRow> {
    const { rows } = await this.db.query(
      `INSERT INTO content (type, level, category, body_json, source, approved, suggested_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [c.type, c.level, c.category, JSON.stringify(c.body), c.source, c.approved, c.suggestedBy ?? null],
    );
    return contentFrom(rows[0]);
  }

  async setContentApproved(id: number, approved: boolean): Promise<void> {
    await this.db.query("UPDATE content SET approved=$2 WHERE id=$1", [id, approved]);
  }

  async deleteContent(id: number): Promise<void> {
    await this.db.query("DELETE FROM content WHERE id=$1 AND source <> 'starter'", [id]);
  }

  async fallacies(level: Level): Promise<Fallacy[]> {
    const rows = await this.listContent({ type: "fallacy", level, approved: true });
    return rows.map((r) => r.body as unknown as Fallacy);
  }

  async fallaciesByKeys(keys: string[]): Promise<Fallacy[]> {
    const { rows } = await this.db.query("SELECT body_json FROM content WHERE type='fallacy' AND key = ANY($1::text[])", [keys]);
    const byKey = new Map(rows.map((r) => [(r.body_json as Fallacy).key, r.body_json as Fallacy]));
    return keys.map((k) => byKey.get(k)).filter((f): f is Fallacy => !!f);
  }
}
