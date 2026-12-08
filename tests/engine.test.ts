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
        const session = await ctx.engine.createSession({ kidIds: [k.id], persona: MODES[mode].defaultPersona === "devils_advocate" && level === "younger" ? "skeptic" : MODES[mode].defaultPersona, mode, topic: await topicFor(mode) });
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
        expect(steps.at(-1)).toMatch(/CURRENT STEP \((Recap|Scores)\)/);
      });
    }
  }

  it("every persona can run every single-kid activity for an older kid", async () => {
    const k = await kid("Ana", "older");
    for (const persona of PERSONA_IDS) {
      for (const mode of MODE_IDS.filter((m) => m !== "dinner_table")) {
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
