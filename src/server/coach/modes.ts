import type { Fallacy } from "./content/fallacies.js";
import type { Level, PersonaId } from "./personas.js";
import { getPhilosopher, LEVEL_NAMES } from "./philosophers.js";

export type ModeId =
  | "opinion_defense"
  | "switch_sides"
  | "explain_back"
  | "spot_trick"
  | "headline_check"
  | "dinner_table"
  | "philosopher_arena";

export type SessionTopic =
  | { kind: "opinion"; key?: string; title: string; sides: [string, string] }
  | { kind: "subject"; title: string }
  | { kind: "headline"; key?: string; text: string; source: string; notes: string }
  | { kind: "none" }
  | {
      kind: "philosopher";
      philosopherId: string;
      /** A question from the philosopher's list, or null for the kid's own question. */
      questionId: string | null;
      question: string;
      level: 1 | 2 | 3;
    };

export interface KidRef {
  id: number;
  name: string;
}

export interface DinnerScore {
  kidId: number;
  name: string;
  reasons: number;
  evidence: number;
  responded: number;
  steelman: number;
  total: number;
  praise: string;
}

export interface StageContext {
  level: Level;
  kids: KidRef[];
  topic: SessionTopic;
  /** Number of kid replies already received in this stage. */
  turnInStage: number;
  /** Total kid replies allowed in this stage. */
  stageTurns: number;
  /** Spot the trick: the fallacy to plant in this message. */
  fallacy?: Fallacy;
  /** Spot the trick: the fallacy planted in the previous message. */
  previousFallacy?: Fallacy;
  /** Dinner-table: whose turn it is next. */
  nextSpeaker?: KidRef;
  /** Dinner-table: which kid argues which side. */
  sides?: { kid: KidRef; side: string }[];
  /** Dinner-table: reasoning scores, computed before the recap. */
  scores?: DinnerScore[];
  /** True when the session is being wrapped up early (time limit). */
  timeUp?: boolean;
}

export interface StageDef {
  id: string;
  label: string;
  /** Kid replies in this stage before moving on. 0 = coach speaks once, then the session ends. */
  turns: (level: Level) => number;
  instruct: (ctx: StageContext) => string;
}

export interface ModeDef {
  id: ModeId;
  name: string;
  emoji: string;
  description: string;
  topicKind: SessionTopic["kind"];
  kidCount: 1 | 2;
  defaultPersona: PersonaId;
  recapFocus: string;
  stages: StageDef[];
}

const by = (younger: number, older: number) => (level: Level) => (level === "younger" ? younger : older);

function topicLine(topic: SessionTopic): string {
  switch (topic.kind) {
    case "opinion":
      return `The question is: "${topic.title}" The two sides are: (A) ${topic.sides[0]}; (B) ${topic.sides[1]}.`;
    case "subject":
      return `The subject the kid wants to teach you is: "${topic.title}".`;
    case "headline":
      return `The headline on screen is: "${topic.text}" It comes from: ${topic.source}. Coach-only notes (never read these out, let the kid discover them): ${topic.notes}`;
    case "none":
      return "";
    case "philosopher":
      return philosopherBrief(topic);
  }
}

/** Coach-only briefing for the philosopher's question. */
function philosopherBrief(topic: Extract<SessionTopic, { kind: "philosopher" }>): string {
  const p = getPhilosopher(topic.philosopherId);
  const q = p?.questions.find((x) => x.id === topic.questionId);
  if (!p) return `The question is: "${topic.question}"`;
  if (!q) {
    return `The kid brought their own question: "${topic.question}" ${p.name} never wrote about this exact question, so answer the way ${p.name} would, from their real core ideas, and say honestly that you are applying your ideas to something new. Pick the position the real ${p.name}'s ideas most clearly point to, and keep it for the whole debate. Difficulty: ${LEVEL_NAMES[topic.level]}.`;
  }
  return `The question is: "${q.question}" (difficulty: ${LEVEL_NAMES[q.level]}). Your real position: ${q.position} Your main reasoning: ${q.argument} The best-known objection to your view (coach-only, save it for the reveal unless the kid finds it): ${q.objection}`;
}

function roundLine(ctx: StageContext): string {
  return `This is round ${ctx.turnInStage + 1} of ${ctx.stageTurns} in this part.`;
}

function recapStage(focus: string): StageDef {
  return {
    id: "recap",
    label: "Recap",
    turns: () => 0,
    instruct: (ctx) =>
      [
        ctx.timeUp ? "Time is up for today, so wrap up now, warmly." : "The session is over. Give the spoken recap now.",
        "Keep it to about 30 seconds of speech (4 to 6 short sentences).",
        `Cover: ${focus}`,
        "Then give one question to keep thinking about later.",
        "End with a warm goodbye. Do not ask them to reply.",
      ].join(" "),
  };
}

const BASE_MODES: Omit<Record<ModeId, ModeDef>, "philosopher_arena"> = {
  opinion_defense: {
    id: "opinion_defense",
    name: "Opinion defense",
    emoji: "🛡️",
    description: "Pick a side and defend it against tough questions.",
    topicKind: "opinion",
    kidCount: 1,
    defaultPersona: "skeptic",
    recapFocus: "their strongest reason, the weakest spot in their argument, and one thinking move they did well (for example using evidence or changing their mind).",
    stages: [
      {
        id: "intro",
        label: "Pick a side",
        turns: () => 1,
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} Greet the kid in character in one short sentence, read the question, and ask which side they pick and why.`,
      },
      {
        id: "challenge",
        label: "Defend it",
        turns: by(3, 5),
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} ${roundLine(ctx)} Challenge the kid's position with one question or one fair counterpoint. Build on what they just said. If they changed their mind for a good reason, praise that and continue with their new view.`,
      },
      recapStage("their strongest reason, the weakest spot in their argument, and one thinking move they did well."),
    ],
  },

  switch_sides: {
    id: "switch_sides",
    name: "Switch sides",
    emoji: "🔄",
    description: "Defend one side, then argue the opposite. Which was harder?",
    topicKind: "opinion",
    kidCount: 1,
    defaultPersona: "devils_advocate",
    recapFocus: "how well they made the case for the other side, and what switching taught them.",
    stages: [
      {
        id: "intro",
        label: "Pick a side",
        turns: () => 1,
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} Greet the kid in character in one short sentence. Explain the game in one sentence: first they defend a side, then they'll switch and argue the opposite. Ask which side they pick and why.`,
      },
      {
        id: "defend",
        label: "Defend your side",
        turns: by(2, 3),
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} ${roundLine(ctx)} Challenge the side the kid picked with one question or one fair counterpoint.`,
      },
      {
        id: "switch",
        label: "Now switch!",
        turns: by(2, 3),
        instruct: (ctx) =>
          ctx.turnInStage === 0
            ? `${topicLine(ctx.topic)} Announce the switch with energy: now the kid must argue the OPPOSITE side from the one they defended. You now take their original side. Ask them for their best reason for the other side.`
            : `${topicLine(ctx.topic)} ${roundLine(ctx)} The kid is now arguing the opposite of their original view; you argue their original side. Push them to make the other side's case as strong as possible. Praise them when they make a genuinely good argument for a side they don't believe.`,
      },
      {
        id: "reflect",
        label: "Reflect",
        turns: () => 1,
        instruct: () =>
          "Step out of the debate. Ask the kid which side was harder to argue, and whether arguing the other side changed how they think about it at all.",
      },
      recapStage("how well they argued their own side, how well they made the other side's best case, and what switching taught them."),
    ],
  },

  explain_back: {
    id: "explain_back",
    name: "Explain-it-back",
    emoji: "🎓",
    description: "Teach me what you learned. I'll ask questions until it's crystal clear.",
    topicKind: "subject",
    kidCount: 1,
    defaultPersona: "time_traveler",
    recapFocus: "what they explained clearly, the gaps you found, and one thing to look up.",
    stages: [
      {
        id: "intro",
        label: "What did you learn?",
        turns: () => 1,
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} Greet the kid in character in one short sentence and ask them to teach you about it from the very beginning, as if you know nothing.`,
      },
      {
        id: "teach",
        label: "Teach me",
        turns: by(4, 5),
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} ${roundLine(ctx)} Ask one probing question that reveals a gap: a 'why', a 'how does that work', an example, or what would happen in a different case. Never correct them by giving the answer. If they say something wrong, ask a question that helps them notice it. If they don't know, praise them for saying so and suggest it's something to look up later.`,
      },
      recapStage("what they explained really clearly, any gaps or shaky parts you noticed (gently), and one specific thing they could look up to fill a gap."),
    ],
  },

  spot_trick: {
    id: "spot_trick",
    name: "Spot the trick",
    emoji: "🎩",
    description: "I'll make sneaky arguments. Can you catch the trick in each one?",
    topicKind: "none",
    kidCount: 1,
    defaultPersona: "detective",
    recapFocus: "which tricks they spotted, which ones they missed and what those tricks are called.",
    stages: [
      {
        id: "rounds",
        label: "Spot the trick",
        turns: () => 4,
        instruct: (ctx) => {
          const f = ctx.fallacy!;
          const plant = `Now make ONE short, original argument (1 to 2 sentences, about everyday kid life, not copied from the examples) that contains exactly one reasoning trick: "${f.kidName}" (${f.name}): ${f.definition} Example of this trick, for your reference only: "${f.examples[0]}" Do not name the trick. Then ask: "What's the trick?"`;
          if (ctx.turnInStage === 0) {
            return `Greet the kid in character in one short sentence. Explain the game in one sentence: you'll make sneaky arguments, each hiding one reasoning trick, and their job is to spot what's wrong with it. ${roundLine(ctx)} ${plant}`;
          }
          const prev = ctx.previousFallacy!;
          return `The previous argument contained the trick "${prev.kidName}" (${prev.name}): ${prev.definition} First, react to the kid's answer in 1 to 2 sentences: if they spotted the problem (in any words), celebrate and tell them its name; if they missed it, give this hint once or simply explain it kindly: "${prev.hint}". ${roundLine(ctx)} ${plant}`;
        },
      },
      {
        id: "recap",
        label: "Recap",
        turns: () => 0,
        instruct: (ctx) => {
          const prev = ctx.previousFallacy;
          if (!prev) {
            return "Time is up for today. Thank the kid warmly, give one tip for spotting reasoning tricks in real life, and say goodbye. Do not ask them to reply.";
          }
          return `${ctx.timeUp ? "Time is up for today. " : ""}The last argument contained the trick "${prev.kidName}" (${prev.name}): ${prev.definition} First react to their answer in one sentence (name the trick). Then give a spoken recap of about 30 seconds: which tricks they spotted, which they missed and what those are called, and one tip for spotting tricks in real life. End with a warm goodbye. Do not ask them to reply.`;
        },
      },
    ],
  },

  headline_check: {
    id: "headline_check",
    name: "Headline check",
    emoji: "📰",
    description: "Investigate a headline or ad. Who made it, and what are they not telling you?",
    topicKind: "headline",
    kidCount: 1,
    defaultPersona: "detective",
    recapFocus: "the good questions they asked, and the one important question they forgot.",
    stages: [
      {
        id: "intro",
        label: "First look",
        turns: () => 1,
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} Greet the kid in character in one short sentence. Read the headline and its source aloud. Ask what it is trying to make them believe or do.`,
      },
      {
        id: "investigate",
        label: "Investigate",
        turns: by(3, 4),
        instruct: (ctx) =>
          `${topicLine(ctx.topic)} ${roundLine(ctx)} Guide the investigation with one question at a time, covering the checklist over the rounds (skip what they already covered): Who made this, and what do they want? What's missing or not said? Is anything vague or exaggerated? How could we check if it's true? Let them do the discovering.`,
      },
      recapStage("the good questions they asked about the headline, and the one important question they forgot (if any). Give them the checklist to remember: Who made it? What do they want? What's missing? How can I check?"),
    ],
  },

  dinner_table: {
    id: "dinner_table",
    name: "Dinner-table debate",
    emoji: "🍽️",
    description: "Two kids, two sides, one moderator. Points for great reasoning, not for being loud.",
    topicKind: "opinion",
    kidCount: 2,
    defaultPersona: "skeptic",
    recapFocus: "each kid's best reasoning moment and the scores.",
    stages: [
      {
        id: "openings",
        label: "Opening arguments",
        turns: () => 2,
        instruct: (ctx) => {
          const sides = ctx.sides!.map((s) => `${s.kid.name} argues: ${s.side}`).join("; ");
          return ctx.turnInStage === 0
            ? `${topicLine(ctx.topic)} You are the moderator of a friendly debate between ${ctx.kids.map((k) => k.name).join(" and ")}. Sides: ${sides}. Welcome both in one sentence, explain that points go to good reasons, evidence, answering each other's points and stating the other side's best argument, not to being loud. Announce the sides, then invite ${ctx.nextSpeaker!.name} to give their opening argument.`
            : `${topicLine(ctx.topic)} Sides: ${sides}. React to the opening briefly and fairly in one sentence, then invite ${ctx.nextSpeaker!.name} to give their opening argument.`;
        },
      },
      {
        id: "exchange",
        label: "Debate",
        turns: by(4, 4),
        instruct: (ctx) => {
          const sides = ctx.sides!.map((s) => `${s.kid.name} argues: ${s.side}`).join("; ");
          return `${topicLine(ctx.topic)} Sides: ${sides}. ${roundLine(ctx)} Fairly acknowledge what was just said in one sentence (point out a good reasoning move if there was one). Then ask ${ctx.nextSpeaker!.name} a question that makes them respond directly to the other kid's last point. Stay neutral; never say who is winning.`;
        },
      },
      {
        id: "closings",
        label: "Closing",
        turns: () => 2,
        instruct: (ctx) => {
          const sides = ctx.sides!.map((s) => `${s.kid.name} argues: ${s.side}`).join("; ");
          return `${topicLine(ctx.topic)} Sides: ${sides}. Ask ${ctx.nextSpeaker!.name} for a closing statement, and challenge them to include the other side's best argument before saying why theirs is still stronger.`;
        },
      },
      {
        id: "recap",
        label: "Scores",
        turns: () => 0,
        instruct: (ctx) => {
          const scores = (ctx.scores ?? [])
            .map((s) => `${s.name}: ${s.total} points (reasons ${s.reasons}, evidence ${s.evidence}, responding ${s.responded}, best-argument ${s.steelman}). Praise: ${s.praise}`)
            .join(" | ");
          return `${ctx.timeUp ? "Time is up for today. " : ""}The debate is over. Announce the reasoning scores warmly: ${scores || "Scores are unavailable; praise both kids' best moments instead."} Mention one specific great moment from each kid. Make it clear that points were for good reasoning, and that both did well. Keep it to about 30 seconds. End with a question the whole family could talk about at dinner. Do not ask them to reply.`;
        },
      },
    ],
  },
};

export const MODES: Record<ModeId, ModeDef> = {
  ...BASE_MODES,
  philosopher_arena: {
  id: "philosopher_arena",
  name: "Philosopher's Arena",
  emoji: "🏛️",
  description: "Debate a famous philosopher. They'll defend their big idea. Can you find the hole in it?",
  topicKind: "philosopher",
  kidCount: 1,
  defaultPersona: "skeptic",
  recapFocus: "the kid's best objection, what the real philosopher believed, and a famous critic.",
  stages: [
    {
      id: "opening",
      label: "Opening position",
      turns: () => 1,
      instruct: (ctx) =>
        `${topicLine(ctx.topic)} Introduce yourself in character in one short sentence (your name, and when and where you lived, said simply). Then state your position on the question in one or two plain sentences, using your thought experiment or a vivid everyday example if you have one. Ask the kid: do they agree or disagree, and why?`,
    },
    {
      id: "debate",
      label: "Cross-examination",
      turns: by(3, 4),
      instruct: (ctx) =>
        `${topicLine(ctx.topic)} ${roundLine(ctx)} Respond to what the kid just said, in character. Defend your position with your own real reasoning, the way you actually argued. If the kid agrees with you, push them to give a better reason or test them with a tricky case. If they disagree, take their point seriously, answer it, and ask one probing question back. If they make a genuinely strong point, admit it is strong, but explain why you still hold your view.`,
    },
    {
      id: "best_shot",
      label: "Your best shot",
      turns: () => 1,
      instruct: (ctx) =>
        `${topicLine(ctx.topic)} Briefly answer the kid's last point in character, then invite them to give you their very strongest objection to your view, their best shot.`,
    },
    {
      id: "reveal",
      label: "Final word",
      turns: () => 0,
      instruct: (ctx) =>
        [
          ctx.timeUp ? "Time is up for today, so wrap up now, warmly." : "The debate is over.",
          `${topicLine(ctx.topic)}`,
          "First, in character: respond to the kid's best shot honestly (say how strong it was) and give your final word in one or two sentences, still holding your view.",
          'Then say "Stepping out of character for a moment," and in plain words: what the real philosopher believed, one famous thinker or idea that disagreed, and that people still debate this today.',
          "Then name the kid's best thinking move from this debate, and give one question to keep thinking about.",
          "About 6 short sentences in total. End with a warm goodbye. Do not ask them to reply.",
        ].join(" "),
    },
  ],
},
};

export const MODE_IDS = Object.keys(MODES) as ModeId[];

export function isModeId(v: unknown): v is ModeId {
  return typeof v === "string" && v in MODES;
}
