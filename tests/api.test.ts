import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, makeApp, parseNdjson } from "./helpers.js";

type Ctx = Awaited<ReturnType<typeof makeApp>>;
let ctx: Ctx;

beforeEach(async () => {
  ctx = await makeApp();
});
afterAll(closeDb);

function cookieHeader(res: { cookies: { name: string; value: string }[] }, prev = ""): string {
  const map = new Map(prev ? prev.split("; ").map((c) => c.split("=") as [string, string]) : []);
  for (const c of res.cookies) map.set(c.name, c.value);
  return [...map].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function login() {
  const res = await ctx.app.inject({ method: "POST", url: "/api/login", payload: { password: "family-pw" } });
  expect(res.statusCode).toBe(200);
  return cookieHeader(res);
}

async function parentLogin(cookie: string) {
  const res = await ctx.app.inject({ method: "POST", url: "/api/parent/login", payload: { pin: "4321" }, headers: { cookie } });
  expect(res.statusCode).toBe(200);
  return cookieHeader(res, cookie);
}

describe("access control", () => {
  it("requires the family password for kid routes", async () => {
    expect((await ctx.app.inject({ method: "GET", url: "/api/kids" })).statusCode).toBe(401);
    const bad = await ctx.app.inject({ method: "POST", url: "/api/login", payload: { password: "nope" } });
    expect(bad.statusCode).toBe(401);
    const cookie = await login();
    expect((await ctx.app.inject({ method: "GET", url: "/api/kids", headers: { cookie } })).statusCode).toBe(200);
  });

  it("requires the parent PIN for the parent area", async () => {
    const cookie = await login();
    expect((await ctx.app.inject({ method: "GET", url: "/api/parent/kids", headers: { cookie } })).statusCode).toBe(401);
    const wrong = await ctx.app.inject({ method: "POST", url: "/api/parent/login", payload: { pin: "0000" }, headers: { cookie } });
    expect(wrong.statusCode).toBe(401);
    const both = await parentLogin(cookie);
    expect((await ctx.app.inject({ method: "GET", url: "/api/parent/kids", headers: { cookie: both } })).statusCode).toBe(200);
  });

  it("rejects forged cookies", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/api/kids", headers: { cookie: "ct_family=family:99999999999999" } });
    expect(res.statusCode).toBe(401);
  });

  it("rate-limits password guessing", async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) {
      last = (await ctx.app.inject({ method: "POST", url: "/api/login", payload: { password: "guess" } })).statusCode;
    }
    expect(last).toBe(429);
  });
});

describe("a full session over HTTP", () => {
  it("streams the coach reply, accepts voice and typed turns, and shows the parent a summary", async () => {
    const cookie = await parentLogin(await login());
    const kid = (await ctx.app.inject({ method: "POST", url: "/api/parent/kids", headers: { cookie }, payload: { name: "Ana", level: "older" } })).json();
    const cards = (await ctx.app.inject({ method: "GET", url: `/api/content?type=headline&kidIds=${kid.id}`, headers: { cookie } })).json();
    expect(cards.length).toBeGreaterThan(0);
    expect(cards[0].notes).toBeUndefined(); // coach-only notes stay on the server

    const created = await ctx.app.inject({ method: "POST", url: "/api/sessions", headers: { cookie }, payload: { kidIds: [kid.id], persona: "detective", mode: "headline_check", contentId: cards[0].id } });
    expect(created.statusCode).toBe(200);
    const session = created.json();

    const start = await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/start`, headers: { cookie } });
    expect(start.headers["content-type"]).toContain("application/x-ndjson");
    const events = parseNdjson(start.body);
    expect(events.at(-1).type).toBe("done");

    // Voice turn: raw audio body goes through speech-to-text.
    const audio = Buffer.alloc(2000, 1);
    const voice = await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/turn`, headers: { cookie, "content-type": "audio/webm" }, payload: audio });
    const vEvents = parseNdjson(voice.body);
    expect(vEvents[0]).toMatchObject({ type: "kid", text: ctx.stt.transcript });

    // Typed turn.
    const typed = await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/turn`, headers: { cookie }, payload: { text: "The company wants to sell it." } });
    expect(parseNdjson(typed.body).at(-1).type).toBe("done");

    const finish = await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/finish`, headers: { cookie } });
    expect(parseNdjson(finish.body).at(-1)).toMatchObject({ type: "done", ended: true });
    await Promise.all(ctx.engine.background);

    const list = (await ctx.app.inject({ method: "GET", url: "/api/parent/sessions", headers: { cookie } })).json();
    expect(list[0].summary.dinnerQuestion).toBeTruthy();
    const detail = (await ctx.app.inject({ method: "GET", url: `/api/parent/sessions/${session.id}`, headers: { cookie } })).json();
    expect(detail.turns.length).toBeGreaterThanOrEqual(5);
    expect(detail.turns.find((t: { sttMs: number | null }) => t.sttMs !== null)).toBeTruthy();

    // Ended sessions can't take more turns.
    const after = await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/turn`, headers: { cookie }, payload: { text: "hello?" } });
    expect(after.statusCode).toBe(409);
  });

  it("returns a clear error for too-short recordings", async () => {
    const cookie = await parentLogin(await login());
    const kid = (await ctx.app.inject({ method: "POST", url: "/api/parent/kids", headers: { cookie }, payload: { name: "Leo", level: "younger" } })).json();
    const session = (await ctx.app.inject({ method: "POST", url: "/api/sessions", headers: { cookie }, payload: { kidIds: [kid.id], persona: "detective", mode: "spot_trick" } })).json();
    await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/start`, headers: { cookie } });
    const res = await ctx.app.inject({ method: "POST", url: `/api/sessions/${session.id}/turn`, headers: { cookie, "content-type": "audio/webm" }, payload: Buffer.alloc(10) });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/too short/);
  });
});

describe("content management", () => {
  it("lets kids suggest topics that only appear after a parent approves", async () => {
    const cookie = await parentLogin(await login());
    const kid = (await ctx.app.inject({ method: "POST", url: "/api/parent/kids", headers: { cookie }, payload: { name: "Leo", level: "younger" } })).json();
    const sug = await ctx.app.inject({ method: "POST", url: "/api/suggestions", headers: { cookie }, payload: { kidId: kid.id, title: "Should pizza count as a vegetable?", sides: ["Yes", "No"] } });
    expect(sug.statusCode).toBe(200);
    const visible = () => ctx.app.inject({ method: "GET", url: `/api/content?type=topic&kidIds=${kid.id}`, headers: { cookie } }).then((r) => r.json());
    expect((await visible()).some((c: { title: string }) => c.title.includes("pizza"))).toBe(false);
    const all = (await ctx.app.inject({ method: "GET", url: "/api/parent/content", headers: { cookie } })).json();
    const pending = all.find((c: { source: string; approved: boolean }) => c.source === "kid" && !c.approved);
    await ctx.app.inject({ method: "PATCH", url: `/api/parent/content/${pending.id}`, headers: { cookie }, payload: { approved: true } });
    expect((await visible()).some((c: { title: string }) => c.title.includes("pizza"))).toBe(true);
  });

  it("checks parent-added content against the topic rules", async () => {
    const cookie = await parentLogin(await login());
    ctx.llm.jsonResponder = () => ({ allowed: false, reason: "Too scary for kids." });
    const res = await ctx.app.inject({ method: "POST", url: "/api/parent/content", headers: { cookie }, payload: { type: "headline", text: "Something scary happened", source: "A website" } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toContain("Too scary");
    ctx.llm.jsonResponder = () => ({ allowed: true, reason: "" });
    const ok = await ctx.app.inject({ method: "POST", url: "/api/parent/content", headers: { cookie }, payload: { type: "topic", title: "Should we get a family dog?", sides: ["Yes", "No"] } });
    expect(ok.statusCode).toBe(200);
  });

  it("never deletes starter content", async () => {
    const cookie = await parentLogin(await login());
    const all = (await ctx.app.inject({ method: "GET", url: "/api/parent/content", headers: { cookie } })).json();
    const starter = all.find((c: { source: string }) => c.source === "starter");
    await ctx.app.inject({ method: "DELETE", url: `/api/parent/content/${starter.id}`, headers: { cookie } });
    expect(await ctx.store.getContent(starter.id)).not.toBeNull();
  });
});

describe("voice options", () => {
  it("lists accents, previews a voice and accepts a voice choice", async () => {
    const cookie = await login();
    const catalog = (await ctx.app.inject({ method: "GET", url: "/api/catalog", headers: { cookie } })).json();
    expect(catalog.voice.accents.map((a: { id: string }) => a.id)).toContain("british");
    expect(catalog.voice.defaults.skeptic).toEqual({ accent: "american", gender: "female", age: "adult" });

    const preview = await ctx.app.inject({ method: "POST", url: "/api/voice-preview", headers: { cookie }, payload: { persona: "skeptic", voice: { accent: "british", gender: "male", age: "teen" } } });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().audio).toBeTruthy();
    // A British teen uses British slang, not American.
    expect(ctx.tts.spoken.at(-1)!.text).toContain("innit");
    expect(ctx.tts.spoken.at(-1)!.text).not.toMatch(/real talk|lowkey|no cap/i);

    const bad = await ctx.app.inject({ method: "POST", url: "/api/voice-preview", headers: { cookie }, payload: { persona: "skeptic", voice: { accent: "martian", gender: "male", age: "teen" } } });
    expect(bad.statusCode).toBe(400);

    const pcookie = await parentLogin(cookie);
    const kid = (await ctx.app.inject({ method: "POST", url: "/api/parent/kids", headers: { cookie: pcookie }, payload: { name: "Ana", level: "older" } })).json();
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/sessions",
      headers: { cookie },
      payload: { kidIds: [kid.id], persona: "detective", mode: "spot_trick", voice: { accent: "british", gender: "female", age: "teen" } },
    });
    expect(created.statusCode).toBe(200);
    expect(created.json().voice).toEqual({ accent: "british", gender: "female", age: "teen" });
  });
});

describe("philosopher's arena api", () => {
  it("lists philosophers without the coach-only notes, previews a voice and starts a debate", async () => {
    const cookie = await login();
    const res = await ctx.app.inject({ method: "GET", url: "/api/philosophers", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    const list = res.json();
    expect(list.length).toBeGreaterThan(50);
    const soc = list.find((p: { id: string }) => p.id === "socrates");
    expect(soc).toMatchObject({ name: "Socrates", era: "Ancient" });
    const text = res.body;
    for (const hidden of ['"position"', '"argument"', '"objection"', '"style"', '"avoid"', '"voice"']) expect(text).not.toContain(hidden);

    const preview = await ctx.app.inject({ method: "POST", url: "/api/philosophers/socrates/preview", headers: { cookie } });
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toMatchObject({ designed: false });
    expect(ctx.tts.spoken.at(-1)!.text).toContain("I am Socrates");
    expect((await ctx.app.inject({ method: "POST", url: "/api/philosophers/nobody/preview", headers: { cookie } })).statusCode).toBe(404);

    const pcookie = await parentLogin(cookie);
    const kid = (await ctx.app.inject({ method: "POST", url: "/api/parent/kids", headers: { cookie: pcookie }, payload: { name: "Ana", level: "younger" } })).json();
    const created = await ctx.app.inject({
      method: "POST",
      url: "/api/sessions",
      headers: { cookie },
      payload: { kidIds: [kid.id], persona: "philosopher", mode: "philosopher_arena", philosopherId: "socrates", questionId: soc.questions[0].id },
    });
    expect(created.statusCode, created.body).toBe(200);
    expect(created.json()).toMatchObject({ persona: "philosopher", coach: "Socrates" });

    const voices = await ctx.app.inject({ method: "GET", url: "/api/parent/philosopher-voices", headers: { cookie: pcookie } });
    expect(voices.statusCode).toBe(200);
    expect(voices.json().voices.find((v: { key: string }) => v.key === "greek_old_m")).toBeTruthy();
  });
});

describe("arena map and progress", () => {
  it("serves topics, clusters and links, tags every question, and tracks finished debates", async () => {
    const cookie = await login();
    const map = (await ctx.app.inject({ method: "GET", url: "/api/philosophy-map", headers: { cookie } })).json();
    expect(map.topics.length).toBe(9);
    const list = (await ctx.app.inject({ method: "GET", url: "/api/philosophers", headers: { cookie } })).json();
    const qs = list.flatMap((p: { questions: { topic?: string; stance?: string }[] }) => p.questions);
    expect(qs.every((q: { topic?: string; stance?: string }) => q.topic && q.stance)).toBe(true);

    const pcookie = await parentLogin(cookie);
    const kid = (await ctx.app.inject({ method: "POST", url: "/api/parent/kids", headers: { cookie: pcookie }, payload: { name: "Ana", level: "older" } })).json();
    const qid = list.find((p: { id: string }) => p.id === "socrates").questions[0].id;
    const s = (await ctx.app.inject({ method: "POST", url: "/api/sessions", headers: { cookie }, payload: { kidIds: [kid.id], persona: "philosopher", mode: "philosopher_arena", philosopherId: "socrates", questionId: qid } })).json();
    const empty = (await ctx.app.inject({ method: "GET", url: `/api/kids/${kid.id}/debated`, headers: { cookie } })).json();
    expect(empty.questionIds).toEqual([]);
    await ctx.app.inject({ method: "POST", url: `/api/sessions/${s.id}/start`, headers: { cookie } });
    await ctx.app.inject({ method: "POST", url: `/api/sessions/${s.id}/turn`, headers: { cookie }, payload: { text: "I think you should admit it." } });
    await ctx.app.inject({ method: "POST", url: `/api/sessions/${s.id}/finish`, headers: { cookie } });
    await Promise.all(ctx.engine.background);
    const done = (await ctx.app.inject({ method: "GET", url: `/api/kids/${kid.id}/debated`, headers: { cookie } })).json();
    expect(done.questionIds).toEqual([qid]);
  });
});
