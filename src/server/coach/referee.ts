import type { LlmProvider } from "../providers/llm.js";
import type { KidRef, ModeId, SessionTopic } from "./modes.js";
import { MODES } from "./modes.js";

/**
 * An independent referee that watches each exchange and moves a tug-of-war rope.
 * It has no effect on the coach or the session; it only makes progress visible.
 *
 * Rope: -100..100. Positive = toward the kid (single-kid modes) or toward the
 * first kid in `sides` (dinner-table). Negative = toward the coach / second kid.
 */

export type RefereeMove =
  | "gave_reason"
  | "used_evidence"
  | "answered_challenge"
  | "steelman"
  | "changed_mind"
  | "spotted_trick"
  | "explained_clearly"
  | "asked_good_question"
  | "admitted_unsure"
  | "no_reason"
  | "dodged"
  | "missed_trick"
  | "off_topic";

export const KID_MOVES: RefereeMove[] = [
  "gave_reason",
  "used_evidence",
  "answered_challenge",
  "steelman",
  "changed_mind",
  "spotted_trick",
  "explained_clearly",
  "asked_good_question",
  "admitted_unsure",
];

export const MOVE_LABELS: Record<RefereeMove, string> = {
  gave_reason: "Gave a reason",
  used_evidence: "Used evidence",
  answered_challenge: "Answered the challenge",
  steelman: "Stated the other side fairly",
  changed_mind: "Changed mind for a good reason",
  spotted_trick: "Spotted the trick",
  explained_clearly: "Explained it clearly",
  asked_good_question: "Asked a sharp question",
  admitted_unsure: "Honest about not knowing",
  no_reason: "No reason given",
  dodged: "Dodged the question",
  missed_trick: "Missed the trick",
  off_topic: "Went off topic",
};

export interface RefereeCall {
  /** "kid" | "coach" in single-kid modes; the kid id (as a string) in dinner-table. */
  pull: string;
  points: number;
  move: RefereeMove;
  comment: string;
  /** Rope position after this call. */
  rope: number;
  /** Signed change applied to the rope. */
  delta: number;
}

const POINT_SCALE = 8;

export function applyCall(rope: number, towardPositive: boolean, points: number): { rope: number; delta: number } {
  const delta = (towardPositive ? 1 : -1) * points * POINT_SCALE;
  const next = Math.max(-100, Math.min(100, rope + delta));
  return { rope: next, delta: next - rope };
}

export async function judgeTurn(
  llm: LlmProvider,
  input: {
    mode: ModeId;
    topic: SessionTopic;
    kids: KidRef[];
    speaker: KidRef;
    coachLine: string;
    kidText: string;
    sides?: { kid: KidRef; side: string }[];
  },
): Promise<{ pull: string; points: number; move: RefereeMove; comment: string }> {
  const dinner = input.mode === "dinner_table";
  const moves = Object.keys(MOVE_LABELS);
  const pullOptions = dinner ? input.kids.map((k) => String(k.id)) : ["kid", "coach"];
  const sides = input.sides?.map((s) => `${s.kid.name} (id ${s.kid.id}) argues: ${s.side}`).join("; ");
  const raw = await llm.json<{ pull: string; points: number; move: string; comment: string }>({
    system: `You are the referee of a friendly thinking game for kids aged 10 to 14. You are NOT the coach. You judge one exchange at a time and award points on a debate scoreboard ("pull" means who earns them).
${dinner ? `Two kids debate. Award the pull to whichever kid made the better reasoning move in this exchange (usually the one who just spoke, if they reasoned well; otherwise the other kid). Sides: ${sides}.` : `It's the kid versus the coach. The kid pulls when they make a good thinking move. The coach pulls only when the kid clearly dodges, repeats themselves with no reason, or misses the point.`}
Scoring is about HOW they think, never which opinion they hold, and never about grammar, length or speech-recognition typos.
points: 1 = small move, 2 = solid move, 3 = excellent move. Be generous and encouraging with kids: most real attempts earn the kid at least 1. Give the coach at most 2.
move: the single best label for what happened.
comment: an upbeat sports-commentator line of at most 10 words, addressed to the kid by name if helpful, no emoji. Example: "Huge move! Ana backs it up with a real example!" Never mention ropes, pulling or tug-of-war.`,
    prompt: `Activity: ${MODES[input.mode].name}.
Coach said: """${input.coachLine.slice(0, 1200)}"""
${input.speaker.name} replied: """${input.kidText.slice(0, 1200)}"""`,
    schema: {
      type: "object",
      properties: {
        pull: { type: "string", enum: pullOptions },
        points: { type: "integer", enum: [1, 2, 3] },
        move: { type: "string", enum: moves },
        comment: { type: "string" },
      },
      required: ["pull", "points", "move", "comment"],
      additionalProperties: false,
    },
    maxTokens: 2000,
  });
  const pull = pullOptions.includes(raw.pull) ? raw.pull : pullOptions[0];
  let points = Math.max(1, Math.min(3, Math.round(Number(raw.points) || 1)));
  if (!dinner && pull === "coach") points = Math.min(points, 2);
  const move = (moves.includes(raw.move) ? raw.move : "gave_reason") as RefereeMove;
  return { pull, points, move, comment: String(raw.comment ?? "").slice(0, 120) };
}
