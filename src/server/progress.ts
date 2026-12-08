import type { Db } from "./db.js";
import { MODE_IDS } from "./coach/modes.js";

export interface Badge {
  id: string;
  name: string;
  emoji: string;
  description: string;
  earned: boolean;
}

export interface Progress {
  xp: number;
  level: number;
  levelName: string;
  xpIntoLevel: number;
  xpForLevel: number;
  streak: number;
  sessions: number;
  badges: Badge[];
}

const XP_PER_LEVEL = 60;
const LEVEL_NAMES = ["Curious Cub", "Question Asker", "Reason Finder", "Evidence Hunter", "Sharp Thinker", "Debate Ace", "Logic Legend", "Master Mind"];

interface Row {
  id: number;
  mode: string;
  persona: string;
  kid_ids: number[];
  ended: boolean;
  day: string;
  rope: number | null;
  first_kid: number | null;
  kid_turns: number;
  philosopher_id: string | null;
  question_level: number | null;
}

/** Computes XP, level, streak and badges for a kid from their session history. */
export async function kidProgress(db: Db, kidId: number, timeZone: string): Promise<Progress> {
  const { rows: sessions } = await db.query<Row>(
    `SELECT s.id, s.mode, s.persona, s.kid_ids, s.ended_at IS NOT NULL AS ended,
            to_char((s.started_at AT TIME ZONE $2)::date, 'YYYY-MM-DD') AS day,
            (s.state_json->>'rope')::int AS rope,
            (s.state_json->'sides'->0->>'kidId')::int AS first_kid,
            s.topic_json->>'philosopherId' AS philosopher_id,
            (s.topic_json->>'level')::int AS question_level,
            (SELECT COUNT(*)::int FROM turns t WHERE t.session_id = s.id AND t.role = 'kid' AND t.speaker_kid_id = $1) AS kid_turns
       FROM sessions s
      WHERE $1 = ANY(s.kid_ids)
      ORDER BY s.started_at`,
    [kidId, timeZone],
  );
  const { rows: calls } = await db.query<{ move: string; points: number; pull: string; mode: string }>(
    `SELECT t.referee_json->>'move' AS move, (t.referee_json->>'points')::int AS points,
            t.referee_json->>'pull' AS pull, s.mode
       FROM turns t JOIN sessions s ON s.id = t.session_id
      WHERE t.speaker_kid_id = $1 AND t.referee_json IS NOT NULL`,
    [kidId],
  );

  const played = sessions.filter((s) => s.kid_turns > 0);
  const finished = played.filter((s) => s.ended);
  const myPull = (c: { pull: string; mode: string }) => (c.mode === "dinner_table" ? c.pull === String(kidId) : c.pull === "kid");
  const earnedCalls = calls.filter(myPull);
  const xp = earnedCalls.reduce((n, c) => n + c.points * 5, 0) + finished.length * 10;

  // Streak: consecutive days (ending today or yesterday) with at least one played session.
  const days = new Set(played.map((s) => s.day));
  const today = new Date(new Date().toLocaleString("en-US", { timeZone }));
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  let streak = 0;
  const cursor = new Date(today);
  if (!days.has(fmt(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(fmt(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const count = (move: string) => earnedCalls.filter((c) => c.move === move).length;
  const modes = new Set(played.map((s) => s.mode));
  const personas = new Set(played.map((s) => s.persona).filter((p) => p !== "philosopher"));
  const philosophers = new Set(finished.map((s) => s.philosopher_id).filter(Boolean));
  const deepDive = finished.some((s) => s.philosopher_id && (s.question_level ?? 0) >= 3);
  const wonRope = finished.some((s) => {
    const rope = s.rope ?? 0;
    if (s.mode === "dinner_table") return s.first_kid === kidId ? rope >= 50 : rope <= -50;
    return rope >= 60;
  });

  const badges: Badge[] = [
    { id: "first", name: "First Think", emoji: "🌱", description: "Finish your first session", earned: finished.length >= 1 },
    { id: "reasons", name: "Reason Giver", emoji: "🧱", description: "Give 10 good reasons", earned: count("gave_reason") + count("answered_challenge") >= 10 },
    { id: "evidence", name: "Evidence Hunter", emoji: "🔍", description: "Use evidence 5 times", earned: count("used_evidence") >= 5 },
    { id: "fair", name: "Fair Fighter", emoji: "🤝", description: "State the other side's best argument", earned: count("steelman") >= 1 },
    { id: "open", name: "Open Mind", emoji: "💡", description: "Change your mind for a good reason", earned: count("changed_mind") >= 1 },
    { id: "tricks", name: "Trick Spotter", emoji: "🎩", description: "Spot 5 reasoning tricks", earned: count("spotted_trick") >= 5 },
    { id: "teacher", name: "Great Teacher", emoji: "🎓", description: "Explain something clearly 5 times", earned: count("explained_clearly") >= 5 },
    { id: "rope", name: "Rope Champion", emoji: "🏆", description: "Win the tug-of-war by a mile", earned: wonRope },
    { id: "explorer", name: "Explorer", emoji: "🧭", description: "Try every activity", earned: MODE_IDS.every((m) => modes.has(m)) },
    { id: "coaches", name: "Met the Crew", emoji: "🎭", description: "Play with 3 different coaches", earned: personas.size >= 3 },
    { id: "thinkers", name: "Met the Thinkers", emoji: "🏛️", description: "Debate 3 different philosophers", earned: philosophers.size >= 3 },
    { id: "deep", name: "Deep Diver", emoji: "🌊", description: "Finish a Deep dive question with a philosopher", earned: deepDive },
    { id: "streak3", name: "On Fire", emoji: "🔥", description: "Play 3 days in a row", earned: streak >= 3 },
    { id: "ten", name: "Thinking Habit", emoji: "⭐", description: "Finish 10 sessions", earned: finished.length >= 10 },
  ];

  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  return {
    xp,
    level,
    levelName: LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)],
    xpIntoLevel: xp % XP_PER_LEVEL,
    xpForLevel: XP_PER_LEVEL,
    streak,
    sessions: finished.length,
    badges,
  };
}
