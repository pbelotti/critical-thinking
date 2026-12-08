import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { TurnEvent } from "../src/server/coach/engine.js";
import { MODES, MODE_IDS, type ModeId } from "../src/server/coach/modes.js";
import { PERSONA_IDS } from "../src/server/coach/personas.js";
import { closeDb, makeApp } from "./helpers.js";

type Ctx = Awaited<ReturnType<typeof makeApp>>;
let ctx: Ctx;

beforeEach(async () => {
  ctx = await makeApp();
});
afterAll(closeDb);

async function kid(name: string, level: "younger" | "older", extra: Partial<{ dailyMinutesCap: number; unlockedPersonas: string[] }> = {}) {
  return ctx.store.createKid({ name, level, color: "#4f7cff", dailyMinutesCap: extra.dailyMinutesCap ?? 30, unlockedPersonas: extra.unlockedPersonas ?? [] });
}

async function topicId(type: "topic" | "headline") {
  const rows = await ctx.store.listContent({ type, level: "younger", approved: true });
  return rows[0].id;
}

function collect() {
  const events: TurnEvent[] = [];
  return { events, sink: (e: TurnEvent) => events.push(e) };
}

async function topicFor(mode: ModeId) {
  const kind = MODES[mode].topicKind;
  if (kind === "opinion") return { contentId: await topicId("topic") };
  if (kind === "headline") return { contentId: await topicId("headline") };
  if (kind === "subject") return { subject: "photosynthesis" };
  if (kind === "philosopher") return { philosopherId: "socrates", questionId: "socrates-know-nothing" };
  return { none: true as const };
}

/** Plays a session to the end and returns the number of kid turns it took. */
async function playToEnd(sessionId: number, speakers?: number[]) {
  const start = collect();
  await ctx.engine.start(sessionId, start.sink);
  let done = start.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
  let kidTurns = 0;
  while (!done.ended) {
    const c = collect();
    const speaker = speakers ? (done.nextSpeakerId ?? speakers[0]) : undefined;
    await ctx.engine.kidTurn(sessionId, { text: `Answer number ${kidTurns + 1} because of a reason.`, speakerKidId: speaker }, c.sink);
    done = c.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
    expect(done, JSON.stringify(c.events)).toBeTruthy();
    kidTurns++;
    expect(kidTurns).toBeLessThan(30);
  }
  await Promise.all(ctx.engine.background);
  return kidTurns;
}

describe("every activity runs start to finish", () => {
  for (const mode of MODE_IDS.filter((m) => m !== "dinner_table")) {
    for (const level of ["younger", "older"] as const) {
      it(`${mode} (${level})`, async () => {
        const k = await kid("Ana", level);
        const session = await ctx.engine.createSession({ kidIds: [k.id], persona: mode === "philosopher_arena" ? "philosopher" : MODES[mode].defaultPersona === "devils_advocate" && level === "younger" ? "skeptic" : MODES[mode].defaultPersona, mode, topic: await topicFor(mode) });
        const kidTurns = await playToEnd(session.id);
        const expected = MODES[mode].stages.reduce((n, s) => n + s.turns(level), 0);
        expect(kidTurns).toBe(expected);
        const final = await ctx.store.getSession(session.id);
        expect(final!.endedAt).not.toBeNull();
        expect(final!.summary?.summary).toBeTruthy();
        const turns = await ctx.store.listTurns(session.id);
        expect(turns.filter((t) => t.role === "coach")).toHaveLength(kidTurns + 1);
        // Every coach turn received the matching step instruction.
        const steps = ctx.llm.calls.map((c) => c.step);
        expect(steps.at(-1)).toMatch(/CURRENT STEP \((Recap|Scores|Final word)\)/);
      });
    }
  }

  it("every persona can run every single-kid activity for an older kid", async () => {
    const k = await kid("Ana", "older");
    for (const persona of PERSONA_IDS) {
      for (const mode of MODE_IDS.filter((m) => m !== "dinner_table" && m !== "philosopher_arena")) {
        const s = await ctx.engine.createSession({ kidIds: [k.id], persona, mode, topic: await topicFor(mode) });
        const c = collect();
        await ctx.engine.start(s.id, c.sink);
        expect(c.events.at(-1)?.type).toBe("done");
        await ctx.store.endSession(s.id);
      }
    }
    expect(ctx.llm.calls.every((c) => c.system.includes("Core rules"))).toBe(true);
  });
});

describe("spot the trick", () => {
  it("plants a different fallacy each round and explains the previous one", async () => {
    const k = await kid("Leo", "younger");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "detective", mode: "spot_trick", topic: { none: true } });
    expect(new Set(s.state.fallacyKeys).size).toBe(s.state.fallacyKeys!.length);
    await playToEnd(s.id);
    const steps = ctx.llm.calls.map((c) => c.step);
    const planted = steps.slice(0, 4).map((st) => /contains exactly one reasoning trick: "([^"]+)"/.exec(st)?.[1]);
    expect(planted.every(Boolean)).toBe(true);
    expect(new Set(planted).size).toBe(4);
    // Round 2 explains round 1's trick.
    expect(steps[1]).toContain(`The previous argument contained the trick "${planted[0]}"`);
    expect(steps[4]).toContain(`The last argument contained the trick "${planted[3]}"`);
    // Younger kids only get the six simpler fallacies.
    const keys = s.state.fallacyKeys!;
    expect(keys.every((key) => ["f-bandwagon", "f-name-calling", "f-all-or-nothing", "f-slippery-slope", "f-authority", "f-cherry-picking"].includes(key))).toBe(true);
  });
});

describe("dinner-table mode", () => {
  it("alternates speakers, balances turns, and scores reasoning", async () => {
    const a = await kid("Ana", "older");
    const b = await kid("Leo", "younger");
    ctx.llm.jsonResponder = (req) => {
      const props = (req.schema as { properties: Record<string, unknown> }).properties;
      if ("scores" in props) {
        return { scores: [
          { kidId: a.id, reasons: 4, evidence: 3, responded: 5, steelman: 2, praise: "Great rebuttal." },
          { kidId: b.id, reasons: 9, evidence: 2, responded: 3, steelman: 4, praise: "Lovely example." },
        ] };
      }
      if ("flag" in props) return { flag: "none", note: "" };
      return { summary: "s", strengths: [], growth: [], dinnerQuestion: "q" };
    };
    const s = await ctx.engine.createSession({ kidIds: [a.id, b.id], persona: "skeptic", mode: "dinner_table", topic: { contentId: await topicId("topic") } });
    expect(s.state.sides).toHaveLength(2);
    expect(new Set(s.state.sides!.map((x) => x.side)).size).toBe(2);
    const first = s.state.sides![0].kidId;

    const start = collect();
    await ctx.engine.start(s.id, start.sink);
    const done0 = start.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
    expect(done0.nextSpeakerId).toBe(first);

    // The first kid speaks twice in a row (wrong button); the other kid should be called on next.
    const c1 = collect();
    await ctx.engine.kidTurn(s.id, { text: "Opening.", speakerKidId: first }, c1.sink);
    const c2 = collect();
    await ctx.engine.kidTurn(s.id, { text: "Me again.", speakerKidId: first }, c2.sink);
    const second = s.kidIds.find((id) => id !== first)!;
    expect((c2.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>).nextSpeakerId).toBe(second);
    const secondName = second === a.id ? "Ana" : "Leo";
    expect(ctx.llm.calls.at(-1)!.step).toContain(`Then ask ${secondName} a question`);

    let done = c2.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
    let n = 0;
    while (!done.ended && n++ < 20) {
      const c = collect();
      await ctx.engine.kidTurn(s.id, { text: "Because of evidence.", speakerKidId: done.nextSpeakerId! }, c.sink);
      done = c.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
    }
    expect(done.ended).toBe(true);
    const final = await ctx.store.getSession(s.id);
    const ana = final!.scores!.find((x) => x.kidId === a.id)!;
    const leo = final!.scores!.find((x) => x.kidId === b.id)!;
    expect(ana.total).toBe(14);
    expect(leo.reasons).toBe(5); // clamped from 9
    expect(ctx.llm.calls.at(-1)!.step).toContain("Ana: 14 points");
    // Transcript labels each kid for the model.
    expect(JSON.stringify(ctx.llm.calls.at(-1)!.messages)).toContain("[Ana]:");
  });

  it("needs exactly two different kids", async () => {
    const a = await kid("Ana", "older");
    await expect(ctx.engine.createSession({ kidIds: [a.id, a.id], persona: "skeptic", mode: "dinner_table", topic: { contentId: await topicId("topic") } })).rejects.toThrow(/two different kids/);
  });
});

describe("safety and limits", () => {
  it("pauses the session and flags it when a kid says something unsafe", async () => {
    const k = await kid("Leo", "younger");
    ctx.llm.jsonResponder = (req) => {
      const props = (req.schema as { properties: Record<string, unknown> }).properties;
      if ("flag" in props) return { flag: "self_harm", note: "Mentioned wanting to hurt themselves." };
      return { summary: "s", strengths: [], growth: [], dinnerQuestion: "q" };
    };
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    const c = collect();
    await ctx.engine.kidTurn(s.id, { text: "something worrying" }, c.sink);
    const types = c.events.map((e) => e.type);
    expect(types).toContain("paused");
    expect(types).not.toContain("delta"); // the normal reply never reached the kid
    const final = await ctx.store.getSession(s.id);
    expect(final!.flagged).toBe(true);
    expect(final!.endedAt).not.toBeNull();
    const turns = await ctx.store.listTurns(s.id);
    expect(turns.find((t) => t.role === "kid")!.safety!.flag).toBe("self_harm");
  });

  it("flags personal info but keeps going", async () => {
    const k = await kid("Leo", "younger");
    ctx.llm.jsonResponder = (req) => ("flag" in (req.schema as { properties: object }).properties ? { flag: "personal_info", note: "Shared a school name." } : {});
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    const c = collect();
    await ctx.engine.kidTurn(s.id, { text: "I go to Example School" }, c.sink);
    expect(c.events.map((e) => e.type)).toContain("delta");
    expect((await ctx.store.getSession(s.id))!.flagged).toBe(true);
  });

  it("enforces the daily minutes cap", async () => {
    const k = await kid("Leo", "younger", { dailyMinutesCap: 5 });
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    const db = (ctx.store as unknown as { db: { query: (q: string, p: unknown[]) => Promise<unknown> } }).db;
    await db.query("UPDATE sessions SET started_at = now() - interval '6 minutes', ended_at = now() WHERE id=$1", [s.id]);
    await expect(ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } })).rejects.toThrow(/used today's 5 minutes/);
  });

  it("jumps to the recap when time is up", async () => {
    const k = await kid("Ana", "older");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    const db = (ctx.store as unknown as { db: { query: (q: string, p: unknown[]) => Promise<unknown> } }).db;
    await db.query("UPDATE sessions SET started_at = now() - interval '11 minutes' WHERE id=$1", [s.id]);
    const c = collect();
    await ctx.engine.kidTurn(s.id, { text: "My side is A." }, c.sink);
    const done = c.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
    expect(done.ended).toBe(true);
    expect(ctx.llm.calls.at(-1)!.step).toContain("Time is up");
  });

  it("keeps the Devil's Advocate locked for younger kids until a parent unlocks it", async () => {
    const k = await kid("Leo", "younger");
    await expect(ctx.engine.createSession({ kidIds: [k.id], persona: "devils_advocate", mode: "switch_sides", topic: { contentId: await topicId("topic") } })).rejects.toThrow(/locked/);
    const unlocked = await kid("Mia", "younger", { unlockedPersonas: ["devils_advocate"] });
    const s = await ctx.engine.createSession({ kidIds: [unlocked.id], persona: "devils_advocate", mode: "switch_sides", topic: { contentId: await topicId("topic") } });
    expect(s.persona).toBe("devils_advocate");
  });

  it("hides older-only cards from younger kids", async () => {
    const k = await kid("Leo", "younger");
    const older = (await ctx.store.listContent({ type: "topic", approved: true })).find((c) => c.level === "older")!;
    await expect(ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: older.id } })).rejects.toThrow(/older kids/);
  });

  it("rejects a second turn while one is in progress", async () => {
    const k = await kid("Ana", "older");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    const a = ctx.engine.kidTurn(s.id, { text: "one" }, () => {});
    await expect(ctx.engine.kidTurn(s.id, { text: "two" }, () => {})).rejects.toThrow(/Still working/);
    await a;
  });

  it("finish gives a recap early", async () => {
    const k = await kid("Ana", "older");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    await ctx.engine.kidTurn(s.id, { text: "A, because..." }, () => {});
    const c = collect();
    await ctx.engine.finish(s.id, c.sink);
    expect((c.events.at(-1) as Extract<TurnEvent, { type: "done" }>).ended).toBe(true);
    expect(ctx.llm.calls.at(-1)!.step).toContain("CURRENT STEP (Recap)");
  });
});

describe("voice output", () => {
  it("speaks each sentence with the persona's voice, in order", async () => {
    const k = await kid("Ana", "older");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "time_traveler", mode: "explain_back", topic: { subject: "volcanoes" } });
    const c = collect();
    await ctx.engine.start(s.id, c.sink);
    const audio = c.events.filter((e) => e.type === "audio") as Extract<TurnEvent, { type: "audio" }>[];
    expect(audio.map((a) => a.seq)).toEqual([0, 1, 2]);
    expect(ctx.tts.spoken.every((x) => x.voice === "time_traveler")).toBe(true);
    // Audio for sentence 1 arrives before the whole reply is finished streaming.
    const firstAudio = c.events.findIndex((e) => e.type === "audio");
    const lastDelta = c.events.map((e) => e.type).lastIndexOf("delta");
    expect(firstAudio).toBeLessThan(lastDelta);
    const turns = await ctx.store.listTurns(s.id);
    expect(turns[0].ttsFirstAudioMs).not.toBeNull();
    expect(turns[0].llmFirstTokenMs).not.toBeNull();
  });
});

describe("persona permissions (parent allow/block)", () => {
  it("a parent can block the Devil's Advocate for an older kid, and allow it for a younger kid", async () => {
    const { personaOverrides } = await import("../src/server/coach/personas.js");
    const blocked = personaOverrides("older", { devils_advocate: false });
    const older = await ctx.store.createKid({ name: "Ana", level: "older", color: "#4f7cff", dailyMinutesCap: 30, unlockedPersonas: blocked.unlocked, lockedPersonas: blocked.locked });
    await expect(ctx.engine.createSession({ kidIds: [older.id], persona: "devils_advocate", mode: "switch_sides", topic: { contentId: await topicId("topic") } })).rejects.toThrow(/locked/);
    const allowed = personaOverrides("younger", { devils_advocate: true });
    const younger = await ctx.store.createKid({ name: "Leo", level: "younger", color: "#4f7cff", dailyMinutesCap: 30, unlockedPersonas: allowed.unlocked, lockedPersonas: allowed.locked });
    const s = await ctx.engine.createSession({ kidIds: [younger.id], persona: "devils_advocate", mode: "switch_sides", topic: { contentId: await topicId("topic") } });
    expect(s.persona).toBe("devils_advocate");
  });

  it("dinner-table respects a block on either kid", async () => {
    const { personaOverrides } = await import("../src/server/coach/personas.js");
    const o = personaOverrides("older", { skeptic: false });
    const a = await ctx.store.createKid({ name: "Ana", level: "older", color: "#4f7cff", dailyMinutesCap: 30, unlockedPersonas: o.unlocked, lockedPersonas: o.locked });
    const b = await kid("Leo", "older");
    await expect(ctx.engine.createSession({ kidIds: [a.id, b.id], persona: "skeptic", mode: "dinner_table", topic: { contentId: await topicId("topic") } })).rejects.toThrow(/locked for Ana/);
  });
});

describe("referee tug-of-war", () => {
  it("moves the rope after each kid turn and sends a referee event before 'done'", async () => {
    const k = await kid("Ana", "older");
    const calls = [
      { pull: "kid", points: 3, move: "used_evidence", comment: "Huge pull!" },
      { pull: "coach", points: 3, move: "dodged", comment: "The coach tugs back." },
    ];
    let i = 0;
    ctx.llm.jsonResponder = (req) => {
      const props = (req.schema as { properties: Record<string, unknown> }).properties;
      if ("pull" in props) return calls[i++];
      if ("flag" in props) return { flag: "none", note: "" };
      return { summary: "s", strengths: [], growth: [], dinnerQuestion: "q" };
    };
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    const c1 = collect();
    await ctx.engine.kidTurn(s.id, { text: "Studies show dogs lower stress." }, c1.sink);
    const types = c1.events.map((e) => e.type);
    expect(types.indexOf("referee")).toBeGreaterThan(-1);
    expect(types.indexOf("referee")).toBeLessThan(types.indexOf("done"));
    const ref = c1.events.find((e) => e.type === "referee") as Extract<TurnEvent, { type: "referee" }>;
    expect(ref).toMatchObject({ rope: 24, delta: 24, label: "Used evidence" });
    expect((c1.events.at(-1) as Extract<TurnEvent, { type: "done" }>).rope).toBe(24);

    const c2 = collect();
    await ctx.engine.kidTurn(s.id, { text: "whatever" }, c2.sink);
    const ref2 = c2.events.find((e) => e.type === "referee") as Extract<TurnEvent, { type: "referee" }>;
    expect(ref2.delta).toBe(-16); // coach capped at 2 points
    expect(ref2.rope).toBe(8);
    expect((await ctx.store.getSession(s.id))!.state.rope).toBe(8);
    const turns = await ctx.store.listTurns(s.id);
    expect(turns.filter((t) => t.referee).map((t) => t.referee!.move)).toEqual(["used_evidence", "dodged"]);
  });

  it("pulls toward the kid who reasoned better in dinner-table", async () => {
    const a = await kid("Ana", "older");
    const b = await kid("Leo", "older");
    const s = await ctx.engine.createSession({ kidIds: [a.id, b.id], persona: "skeptic", mode: "dinner_table", topic: { contentId: await topicId("topic") } });
    const second = s.state.sides![1].kidId;
    ctx.llm.jsonResponder = (req) => {
      const props = (req.schema as { properties: Record<string, unknown> }).properties;
      if ("pull" in props) return { pull: String(second), points: 2, move: "answered_challenge", comment: "Nice!" };
      return { flag: "none", note: "" };
    };
    await ctx.engine.start(s.id, () => {});
    const c = collect();
    await ctx.engine.kidTurn(s.id, { text: "I disagree because...", speakerKidId: second }, c.sink);
    const ref = c.events.find((e) => e.type === "referee") as Extract<TurnEvent, { type: "referee" }>;
    expect(ref.rope).toBe(-16); // negative = toward the second kid
  });

  it("never lets the referee speak when the safety check pauses a session", async () => {
    const k = await kid("Leo", "younger");
    ctx.llm.jsonResponder = (req) => {
      const props = (req.schema as { properties: Record<string, unknown> }).properties;
      if ("flag" in props) return { flag: "unsafe", note: "x" };
      if ("pull" in props) return { pull: "kid", points: 2, move: "gave_reason", comment: "c" };
      return { summary: "s", strengths: [], growth: [], dinnerQuestion: "q" };
    };
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await ctx.engine.start(s.id, () => {});
    const c = collect();
    await ctx.engine.kidTurn(s.id, { text: "something worrying" }, c.sink);
    expect(c.events.map((e) => e.type)).not.toContain("referee");
  });
});

describe("kid progress", () => {
  it("earns XP, levels and badges from referee calls and finished sessions", async () => {
    const { kidProgress } = await import("../src/server/progress.js");
    const k = await kid("Ana", "older");
    ctx.llm.jsonResponder = (req) => {
      const props = (req.schema as { properties: Record<string, unknown> }).properties;
      if ("pull" in props) return { pull: "kid", points: 3, move: "changed_mind", comment: "Wow" };
      if ("flag" in props) return { flag: "none", note: "" };
      return { summary: "s", strengths: [], growth: [], dinnerQuestion: "q" };
    };
    const before = await kidProgress(ctx.store.db, k.id, "UTC");
    expect(before).toMatchObject({ xp: 0, level: 1, streak: 0 });
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await playToEnd(s.id);
    const after = await kidProgress(ctx.store.db, k.id, "UTC");
    // 6 kid turns x 3 points x 5 XP = 90, capped at 40 per game, + 10 for finishing
    expect(after.xp).toBe(50);
    expect(after).toMatchObject({ level: 1, xpIntoLevel: 50, xpForLevel: 60 });
    const s2 = await ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "opinion_defense", topic: { contentId: await topicId("topic") } });
    await playToEnd(s2.id);
    // 100 XP: level 2 starts at 60 and the next level costs 80.
    expect(await kidProgress(ctx.store.db, k.id, "UTC")).toMatchObject({ xp: 100, level: 2, xpIntoLevel: 40, xpForLevel: 80 });
    expect(after.streak).toBe(1);
    const earned = after.badges.filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["first", "open", "rope"]));
  });
});

describe("coach voice choices", () => {
  it("uses the chosen voice and teen style, and remembers them on the session", async () => {
    const k = await kid("Ana", "older");
    const s = await ctx.engine.createSession({
      kidIds: [k.id],
      persona: "detective",
      mode: "opinion_defense",
      topic: { contentId: await topicId("topic") },
      voice: { accent: "american", gender: "female", age: "teen" },
    });
    expect(s.state.voice?.age).toBe("teen");
    const chosen = s.state.voice!.voiceId;
    const premade = (await import("../src/server/coach/voices.js")).PREMADE_VOICES.find((v) => v.id === chosen)!;
    expect(premade).toMatchObject({ accent: "american", gender: "female", age: "young" });

    const c = collect();
    await ctx.engine.start(s.id, c.sink);
    expect(ctx.llm.calls[0].system).toContain("teenage version");
    expect(ctx.tts.spoken.length).toBeGreaterThan(0);
    expect(ctx.tts.spoken.every((x) => x.voice === chosen)).toBe(true);
  });

  it("adult voices keep the normal style and add accent flavor", async () => {
    const k = await kid("Leo", "younger");
    const s = await ctx.engine.createSession({
      kidIds: [k.id],
      persona: "skeptic",
      mode: "opinion_defense",
      topic: { contentId: await topicId("topic") },
      voice: { accent: "british", gender: "male", age: "adult" },
    });
    await ctx.engine.start(s.id, collect().sink);
    expect(ctx.llm.calls[0].system).not.toContain("teenage version");
    expect(ctx.llm.calls[0].system).toContain("British accent");
  });
});

describe("philosopher's arena", () => {
  it("plays a classic question with the philosopher's position and fixed voice", async () => {
    const { getPhilosopher } = await import("../src/server/coach/philosophers.js");
    const soc = getPhilosopher("socrates")!;
    const q = soc.questions[0];
    const k = await kid("Ana", "younger");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "philosopher", mode: "philosopher_arena", topic: { philosopherId: "socrates", questionId: q.id } });
    expect(s.persona).toBe("philosopher");
    expect(s.topic).toMatchObject({ kind: "philosopher", philosopherId: "socrates", questionId: q.id, level: q.level });
    expect(s.state.voice?.voiceId).toBeTruthy();

    const turns = await playToEnd(s.id);
    const sys = ctx.llm.calls[0].system;
    expect(sys).toContain("Socrates");
    expect(sys).toMatch(/never switch sides/i);
    expect(ctx.llm.calls[0].system + ctx.llm.calls[0].step).toContain(q.position);
    expect(ctx.tts.spoken.every((x) => x.voice === s.state.voice!.voiceId)).toBe(true);
    expect(turns).toBe(1 + 3 + 1);
    const last = ctx.llm.calls.at(-1)!.step;
    expect(last).toContain("Stepping out of character");
    const ended = (await ctx.store.getSession(s.id))!;
    expect(ended.endedAt).not.toBeNull();
  });

  it("lets the kid bring their own question and checks it", async () => {
    const k = await kid("Leo", "older");
    const s = await ctx.engine.createSession({ kidIds: [k.id], persona: "philosopher", mode: "philosopher_arena", topic: { philosopherId: "kant", question: "Should phones be allowed at dinner?", level: 2 } });
    expect(s.topic).toMatchObject({ kind: "philosopher", questionId: null, question: "Should phones be allowed at dinner?", level: 2 });
    await ctx.engine.start(s.id, collect().sink);
    expect(ctx.llm.calls[0].step).toContain("brought their own question");
    await expect(
      ctx.engine.createSession({ kidIds: [k.id], persona: "philosopher", mode: "philosopher_arena", topic: { philosopherId: "nobody", questionId: "x" } }),
    ).rejects.toThrow(/isn't available/);
    await expect(
      ctx.engine.createSession({ kidIds: [k.id], persona: "skeptic", mode: "philosopher_arena", topic: { philosopherId: "kant", question: "hi" } }),
    ).rejects.toThrow(/few words/);
  });
});

describe("finish button", () => {
  it("wraps up even when the coach spoke last", async () => {
    const { FINISH_MESSAGE } = await import("../src/server/coach/prompt.js");
    for (const [mode, persona, topic] of [
      ["opinion_defense", "skeptic", { contentId: await topicId("topic") }],
      ["philosopher_arena", "philosopher", { philosopherId: "socrates", questionId: "socrates-know-nothing" }],
    ] as const) {
      const k = await kid("Ana", "older");
      const s = await ctx.engine.createSession({ kidIds: [k.id], persona, mode, topic });
      await ctx.engine.start(s.id, collect().sink);
      await ctx.engine.kidTurn(s.id, { text: "Because it is fair to everyone." }, collect().sink);
      const c = collect();
      await ctx.engine.finish(s.id, c.sink);
      const done = c.events.find((e) => e.type === "done") as Extract<TurnEvent, { type: "done" }>;
      expect(done?.ended, JSON.stringify(c.events)).toBe(true);
      expect(ctx.llm.calls.at(-1)!.messages.at(-1)).toEqual({ role: "user", content: FINISH_MESSAGE });
    }
  });
});
