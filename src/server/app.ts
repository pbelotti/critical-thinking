import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z } from "zod";
import { clearCookies, hasFamily, hasParent, RateLimiter, safeEqual, setFamily, setParent } from "./auth.js";
import { configProblems, type Config } from "./config.js";
import { coachName, Engine, EngineError, levelOf, topicTitle, type Sink, type TurnEvent } from "./coach/engine.js";
import { MODES, MODE_IDS, isModeId } from "./coach/modes.js";
import { PERSONAS, PERSONA_IDS, isPersonaId, personaAllowed, personaOverrides } from "./coach/personas.js";
import { checkContent } from "./coach/safety.js";
import type { LlmProvider } from "./providers/llm.js";
import type { SttProvider, TtsProvider } from "./providers/speech.js";
import { kidProgress } from "./progress.js";
import { ACCENTS, DEFAULT_VOICE, previewLine, VoiceCatalog } from "./coach/voices.js";
import { PHILOSOPHERS } from "./coach/philosophers.js";
import { CLUSTERS, LINKS, QUESTION_TAGS, TOPICS } from "./coach/philosophy-map.js";
import { getArchetype, PhilosopherVoices } from "./coach/philosopher-voices.js";
import type { Store } from "./store.js";

export interface AppDeps {
  cfg: Config;
  store: Store;
  llm: LlmProvider;
  stt: SttProvider | null;
  tts: TtsProvider | null;
  logger?: boolean;
  webDir?: string;
  voices?: VoiceCatalog;
  philosopherVoices?: PhilosopherVoices;
}

const here = path.dirname(fileURLToPath(import.meta.url));

const kidSchema = z
  .object({
    name: z.string().trim().min(1).max(30),
    level: z.enum(["younger", "older"]),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4f7cff"),
    dailyMinutesCap: z.number().int().min(5).max(240).default(30),
    /** Which personas this kid may use, e.g. { devils_advocate: false }. Missing = level default. */
    allowedPersonas: z.record(z.string(), z.boolean()).default({}),
  })
  .transform(({ allowedPersonas, ...k }) => {
    const { unlocked, locked } = personaOverrides(k.level, allowedPersonas);
    return { ...k, unlockedPersonas: unlocked as string[], lockedPersonas: locked as string[] };
  });

const newSessionSchema = z.object({
  kidIds: z.array(z.number().int().positive()).min(1).max(2),
  persona: z.string().refine((p) => p === "philosopher" || isPersonaId(p), "unknown persona"),
  mode: z.string().refine(isModeId, "unknown mode"),
  philosopherId: z.string().max(60).optional(),
  questionId: z.string().max(80).optional(),
  question: z.string().max(200).optional(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  contentId: z.number().int().positive().optional(),
  subject: z.string().max(200).optional(),
  voice: z
    .object({
      accent: z.string().refine((a) => ACCENTS.some((x) => x.id === a), "unknown accent"),
      gender: z.enum(["female", "male"]),
      age: z.enum(["adult", "teen"]),
    })
    .optional(),
});

const previewSchema = z.object({
  persona: z.string().refine(isPersonaId, "unknown persona"),
  voice: z.object({
    accent: z.string().refine((a) => ACCENTS.some((x) => x.id === a), "unknown accent"),
    gender: z.enum(["female", "male"]),
    age: z.enum(["adult", "teen"]),
  }),
});

const textTurnSchema = z.object({
  text: z.string().min(1).max(2000),
  speakerKidId: z.number().int().positive().optional(),
});

const contentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("topic"),
    level: z.enum(["all", "older"]).default("all"),
    category: z.string().trim().min(1).max(40).default("Family"),
    title: z.string().trim().min(5).max(200),
    sides: z.tuple([z.string().trim().min(1).max(120), z.string().trim().min(1).max(120)]),
  }),
  z.object({
    type: z.literal("headline"),
    level: z.enum(["all", "older"]).default("all"),
    category: z.string().trim().min(1).max(40).default("Parent-added"),
    text: z.string().trim().min(5).max(300),
    source: z.string().trim().min(2).max(200),
    notes: z.string().trim().max(500).default(""),
  }),
]);

const suggestionSchema = z.object({
  kidId: z.number().int().positive(),
  title: z.string().trim().min(5).max(200),
  sides: z.tuple([z.string().trim().min(1).max(120), z.string().trim().min(1).max(120)]),
});

export async function buildApp(deps: AppDeps): Promise<{ app: FastifyInstance; engine: Engine }> {
  const { cfg, store, llm, stt, tts } = deps;
  const app = Fastify({
    logger: deps.logger ?? false,
    bodyLimit: 15 * 1024 * 1024,
    trustProxy: true,
  });
  const voices = deps.voices ?? new VoiceCatalog();
  const philosopherVoices = deps.philosopherVoices ?? new PhilosopherVoices(store.db, cfg.forceFakeProviders ? undefined : cfg.elevenLabsApiKey);
  await philosopherVoices.load();
  const engine = new Engine({ store, llm, tts, cfg, log: app.log, voices, philosopherVoices });
  const previewLimiter = new RateLimiter(30, 10 * 60_000);
  const previewCache = new Map<string, string>();
  const loginLimiter = new RateLimiter(10, 15 * 60_000);
  const turnLimiter = new RateLimiter(40, 5 * 60_000);
  const sessionLimiter = new RateLimiter(20, 60 * 60_000);
  const secureCookies = cfg.isProduction;

  await app.register(cookie, { secret: cfg.sessionSecret || "dev-only-secret-change-me-dev-only-secret" });

  app.addContentTypeParser(/^audio\/.*/, { parseAs: "buffer" }, (_req, body, done) => done(null, body));
  app.addContentTypeParser("application/octet-stream", { parseAs: "buffer" }, (_req, body, done) => done(null, body));

  app.addHook("onSend", async (_req, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Permissions-Policy", "microphone=(self), camera=()");
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof EngineError) return reply.status(err.status).send({ error: err.message });
    if (err instanceof z.ZodError) return reply.status(400).send({ error: "Invalid request", details: err.issues });
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) app.log.error(err);
    return reply.status(status).send({ error: status >= 500 ? "Something went wrong." : (err as Error).message });
  });

  const requireFamily = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!hasFamily(req)) return reply.status(401).send({ error: "Please enter the family password." });
  };
  const requireParent = async (req: FastifyRequest, reply: FastifyReply) => {
    if (!hasParent(req)) return reply.status(401).send({ error: "Parent PIN required." });
  };

  // ---------------- public ----------------
  app.get("/api/health", async () => ({
    ok: true,
    providers: { llm: llm.name, stt: stt?.name ?? null, tts: tts?.name ?? null },
    problems: configProblems(cfg),
  }));

  app.post("/api/login", async (req, reply) => {
    if (!loginLimiter.allow(`login:${req.ip}`)) return reply.status(429).send({ error: "Too many tries. Wait a few minutes." });
    const { password } = z.object({ password: z.string().max(200) }).parse(req.body);
    if (!cfg.familyPassword || !safeEqual(password, cfg.familyPassword)) {
      return reply.status(401).send({ error: "That's not the family password." });
    }
    setFamily(reply, secureCookies);
    return { ok: true };
  });

  app.post("/api/logout", async (_req, reply) => {
    clearCookies(reply);
    return { ok: true };
  });

  app.get("/api/me", async (req) => ({
    family: hasFamily(req),
    parent: hasParent(req),
    features: { voiceInput: !!stt, voiceOutput: !!tts, practiceRobot: llm.name === "fake" },
  }));

  // ---------------- family (kids) ----------------
  app.register(async (r) => {
    r.addHook("preHandler", requireFamily);

    r.get("/api/catalog", async () => ({
      personas: PERSONA_IDS.map((id) => {
        const p = PERSONAS[id];
        return { id, name: p.name, emoji: p.emoji, tagline: p.tagline, defaultLevels: p.defaultLevels };
      }),
      modes: MODE_IDS.map((id) => {
        const m = MODES[id];
        return { id, name: m.name, emoji: m.emoji, description: m.description, topicKind: m.topicKind, kidCount: m.kidCount, defaultPersona: m.defaultPersona };
      }),
      voice: { accents: voices.accents(), defaults: DEFAULT_VOICE, enabled: !!tts },
    }));

    r.get("/api/kids", async () => {
      const kids = await store.listKids();
      return Promise.all(
        kids.map(async (k) => ({
          id: k.id,
          name: k.name,
          level: k.level,
          color: k.color,
          progress: await kidProgress(store.db, k.id, store.timeZone),
          minutesLeft: Math.max(0, Math.floor(k.dailyMinutesCap - (await store.minutesUsedToday(k.id, cfg.sessionMinutes)))),
          personas: PERSONA_IDS.filter((p) => personaAllowed(p, k.level, k.unlockedPersonas, k.lockedPersonas)),
        })),
      );
    });

    r.get("/api/content", async (req) => {
      const q = z.object({ type: z.enum(["topic", "headline"]), kidIds: z.string().default("") }).parse(req.query);
      const ids = q.kidIds.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
      const kids = ids.length ? await store.getKids(ids) : [];
      const level = kids.length ? levelOf(kids) : "younger";
      const rows = await store.listContent({ type: q.type, level, approved: true });
      return rows.map((c) => ({ id: c.id, category: c.category, level: c.level, ...c.body, notes: undefined }));
    });

    r.get("/api/kids/:id/progress", async (req) => kidProgress(store.db, idParam(req), store.timeZone));

    r.get("/api/philosophers", async () =>
      PHILOSOPHERS.map((p) => ({
        id: p.id,
        name: p.name,
        years: p.years,
        born: p.born,
        place: p.place,
        era: p.era,
        idea: p.idea,
        fact: p.fact,
        look: p.look,
        questions: p.questions.map((q) => ({ id: q.id, level: q.level, question: q.question, ...QUESTION_TAGS[q.id] })),
      })),
    );

    /** Small diagnostics from the browser (e.g. a recording that came back silent). */
    r.post("/api/client-log", async (req) => {
      const body = z.object({ kind: z.string().max(40), ms: z.number().optional() }).parse(req.body);
      req.log.warn({ ...body, ua: req.headers["user-agent"] }, "client report");
      return { ok: true };
    });

    r.get("/api/philosophy-map", async () => ({ topics: TOPICS, clusters: CLUSTERS, links: LINKS }));

    /** Philosopher question ids this kid has finished a debate on (for the ✓ marks). */
    r.get("/api/kids/:id/debated", async (req) => {
      const { rows } = await store.db.query<{ qid: string }>(
        `SELECT DISTINCT s.topic_json->>'questionId' AS qid
           FROM sessions s
          WHERE $1 = ANY(s.kid_ids) AND s.mode = 'philosopher_arena' AND s.ended_at IS NOT NULL
            AND s.topic_json->>'questionId' IS NOT NULL
            AND EXISTS (SELECT 1 FROM turns t WHERE t.session_id = s.id AND t.role = 'kid')`,
        [idParam(req)],
      );
      return { questionIds: rows.map((r) => r.qid) };
    });

    r.post("/api/philosophers/:id/preview", async (req) => {
      if (!previewLimiter.allow(`preview:${req.ip}`)) throw new EngineError(429, "Let's save the voices for the real game!");
      const ph = PHILOSOPHERS.find((x) => x.id === (req.params as { id: string }).id);
      if (!ph) throw new EngineError(404, "Philosopher not found.");
      if (!tts) return { audio: null };
      const { voiceId, designed } = philosopherVoices.voiceFor(ph.voice, voices);
      const key = `${voiceId}|ph|${ph.id}`;
      let audio = previewCache.get(key);
      if (!audio) {
        const text = `Greetings! I am ${ph.name}. ${ph.idea} Do you dare to debate me?`;
        try {
          audio = (await tts.synthesize(text, voiceId)).toString("base64");
        } catch (err) {
          req.log.warn({ err: String(err) }, "philosopher preview failed");
          throw new EngineError(502, "Couldn't play that voice right now.");
        }
        if (previewCache.size > 80) previewCache.delete(previewCache.keys().next().value!);
        previewCache.set(key, audio);
      }
      return { audio, designed };
    });

    r.post("/api/voice-preview", async (req) => {
      if (!previewLimiter.allow(`preview:${req.ip}`)) throw new EngineError(429, "Let's save the voices for the real game!");
      const body = previewSchema.parse(req.body);
      if (!tts) return { audio: null };
      const persona = body.persona as Parameters<typeof previewLine>[0];
      const voice = voices.pick(body.voice, persona);
      const text = previewLine(persona, body.voice);
      const key = `${voice.id}|${persona}|${body.voice.age}|${body.voice.accent}`;
      let audio = previewCache.get(key);
      if (!audio) {
        try {
          audio = (await tts.synthesize(text, voice.id)).toString("base64");
        } catch (err) {
          req.log.warn({ err: String(err) }, "voice preview failed");
          throw new EngineError(502, "Couldn't play that voice right now.");
        }
        if (previewCache.size > 80) previewCache.delete(previewCache.keys().next().value!);
        previewCache.set(key, audio);
      }
      return { audio, voiceName: voice.name, exact: voices.exact(body.voice) };
    });

    r.post("/api/suggestions", async (req, reply) => {
      const body = suggestionSchema.parse(req.body);
      const [kid] = await store.getKids([body.kidId]);
      if (!kid) return reply.status(404).send({ error: "Kid not found." });
      const check = await checkContent(llm, `${body.title} (${body.sides.join(" vs ")})`, "all").catch(() => ({ allowed: true, reason: "" }));
      if (!check.allowed) return reply.status(400).send({ error: "Let's try a different topic idea." });
      await store.addContent({
        type: "topic",
        level: kid.level === "older" ? "older" : "all",
        category: "Kid ideas",
        body: { title: body.title, sides: body.sides },
        source: "kid",
        approved: false,
        suggestedBy: kid.id,
      });
      return { ok: true, message: "Great idea! A parent will check it soon." };
    });

    r.post("/api/sessions", async (req) => {
      if (!sessionLimiter.allow(`session:${req.ip}`)) throw new EngineError(429, "That's a lot of sessions! Take a break and try later.");
      const body = newSessionSchema.parse(req.body);
      const topic = body.philosopherId
        ? { philosopherId: body.philosopherId, questionId: body.questionId, question: body.question, level: body.level }
        : body.contentId
          ? { contentId: body.contentId }
          : body.subject !== undefined
            ? { subject: body.subject }
            : { none: true as const };
      const session = await engine.createSession({
        kidIds: body.kidIds,
        persona: body.persona as never,
        mode: body.mode as never,
        topic,
        voice: body.voice,
      });
      return publicSession(session);
    });

    r.get("/api/sessions/:id", async (req) => {
      const id = idParam(req);
      const session = await store.getSession(id);
      if (!session) throw new EngineError(404, "Session not found.");
      const turns = await store.listTurns(id);
      return { ...publicSession(session), turns: turns.map((t) => ({ role: t.role, text: t.text, speakerKidId: t.speakerKidId })) };
    });

    r.get("/api/sessions/:id/scores", async (req) => {
      const session = await store.getSession(idParam(req));
      if (!session) throw new EngineError(404, "Session not found.");
      return { scores: session.scores ?? null };
    });

    r.post("/api/sessions/:id/start", async (req, reply) => {
      const id = idParam(req);
      await streamEvents(reply, (sink) => engine.start(id, sink));
    });

    r.post("/api/sessions/:id/finish", async (req, reply) => {
      const id = idParam(req);
      await streamEvents(reply, (sink) => engine.finish(id, sink));
    });

    r.post("/api/sessions/:id/turn", async (req, reply) => {
      if (!turnLimiter.allow(`turn:${req.ip}`)) throw new EngineError(429, "Whoa, slow down! Take a breath and try again in a minute.");
      const id = idParam(req);
      const contentType = String(req.headers["content-type"] ?? "");
      if (contentType.startsWith("application/json")) {
        const body = textTurnSchema.parse(req.body);
        await streamEvents(reply, (sink) => engine.kidTurn(id, { text: body.text, speakerKidId: body.speakerKidId }, sink));
        return;
      }
      if (!stt) throw new EngineError(400, "Voice input isn't set up. Type your answer instead.");
      const audio = req.body as Buffer;
      const recordedMs = Number((req.query as Record<string, string>).ms) || 0;
      req.log.info({ bytes: Buffer.isBuffer(audio) ? audio.length : 0, recordedMs, contentType, ua: req.headers["user-agent"] }, "voice turn");
      if (!Buffer.isBuffer(audio) || audio.length < 500) {
        throw new EngineError(
          400,
          recordedMs > 1500 ? "Your mic didn't pick anything up. Tap the mic and try again, or type instead." : "That was too short. Tap the mic, talk, then tap again.",
        );
      }
      const speakerKidId = Number((req.query as Record<string, string>).speakerKidId) || undefined;
      const t0 = Date.now();
      let text: string;
      try {
        text = await stt.transcribe(audio, contentType.split(";")[0]);
      } catch (err) {
        app.log.warn({ err: String(err) }, "speech-to-text failed");
        throw new EngineError(502, "I couldn't hear that. Try again, or type your answer.");
      }
      const sttMs = Date.now() - t0;
      if (!text) throw new EngineError(400, "I didn't catch any words. Try again?");
      await streamEvents(reply, (sink) => engine.kidTurn(id, { text, speakerKidId, sttMs }, sink));
    });
  });

  // ---------------- parent ----------------
  app.register(async (r) => {
    r.post("/api/parent/login", async (req, reply) => {
      if (!hasFamily(req)) return reply.status(401).send({ error: "Please enter the family password." });
      if (!loginLimiter.allow(`pin:${req.ip}`)) return reply.status(429).send({ error: "Too many tries. Wait a few minutes." });
      const { pin } = z.object({ pin: z.string().max(50) }).parse(req.body);
      if (!cfg.parentPin || !safeEqual(pin, cfg.parentPin)) return reply.status(401).send({ error: "Wrong PIN." });
      setParent(reply, secureCookies);
      return { ok: true };
    });

    r.register(async (p) => {
      p.addHook("preHandler", requireParent);

      p.get("/api/parent/kids", async () =>
        (await store.listKids()).map((k) => ({
          ...k,
          allowedPersonas: Object.fromEntries(PERSONA_IDS.map((id) => [id, personaAllowed(id, k.level, k.unlockedPersonas, k.lockedPersonas)])),
        })),
      );
      p.post("/api/parent/kids", async (req) => store.createKid(kidSchema.parse(req.body)));
      p.put("/api/parent/kids/:id", async (req) => {
        const kid = await store.updateKid(idParam(req), kidSchema.parse(req.body));
        if (!kid) throw new EngineError(404, "Kid not found.");
        return kid;
      });
      p.delete("/api/parent/kids/:id", async (req) => {
        await store.deleteKid(idParam(req));
        return { ok: true };
      });

      p.get("/api/parent/sessions", async (req) => {
        const q = z.object({ kidId: z.coerce.number().int().positive().optional() }).parse(req.query);
        const sessions = await store.listSessions({ kidId: q.kidId, limit: 100 });
        return sessions.map((s) => ({ ...publicSession(s), summary: s.summary, scores: s.scores, flagged: s.flagged }));
      });

      p.get("/api/parent/sessions/:id", async (req) => {
        const id = idParam(req);
        const s = await store.getSession(id);
        if (!s) throw new EngineError(404, "Session not found.");
        const turns = await store.listTurns(id);
        return { ...publicSession(s), summary: s.summary, scores: s.scores, flagged: s.flagged, topic: s.topic, turns };
      });

      p.get("/api/parent/stats", async () => store.latencyStats(7));

      p.get("/api/parent/philosopher-voices", async () => {
        const used = new Map<string, string[]>();
        for (const ph of PHILOSOPHERS) used.set(ph.voice, [...(used.get(ph.voice) ?? []), ph.name]);
        return {
          status: philosopherVoices.status,
          voices: philosopherVoices
            .list()
            .filter((v) => used.has(v.key))
            .map((v) => ({ ...v, description: getArchetype(v.key).description, philosophers: used.get(v.key) })),
        };
      });

      p.post("/api/parent/philosopher-voices/create", async () => {
        if (!tts) throw new EngineError(400, "Voice output isn't set up (no ElevenLabs key).");
        const keys = [...new Set(PHILOSOPHERS.map((ph) => ph.voice))];
        void philosopherVoices.provision(keys).catch(() => {});
        return { started: true };
      });

      p.get("/api/parent/content", async () => {
        const rows = await store.listContent({});
        return rows.filter((c) => c.type !== "fallacy");
      });

      p.post("/api/parent/content", async (req) => {
        const body = contentSchema.parse(req.body);
        const text = body.type === "topic" ? `${body.title} (${body.sides.join(" vs ")})` : `${body.text} (source: ${body.source})`;
        const check = await checkContent(llm, text, body.level);
        if (!check.allowed) throw new EngineError(400, `This doesn't fit the topic rules: ${check.reason}`);
        const content =
          body.type === "topic"
            ? { title: body.title, sides: body.sides }
            : { text: body.text, source: body.source, notes: body.notes || "Investigate who made it, what they want, what's missing and how to check it." };
        return store.addContent({ type: body.type, level: body.level, category: body.category, body: content, source: "parent", approved: true });
      });

      p.patch("/api/parent/content/:id", async (req) => {
        const { approved } = z.object({ approved: z.boolean() }).parse(req.body);
        await store.setContentApproved(idParam(req), approved);
        return { ok: true };
      });

      p.delete("/api/parent/content/:id", async (req) => {
        await store.deleteContent(idParam(req));
        return { ok: true };
      });
    });
  });

  // ---------------- static web app ----------------
  const webDir = deps.webDir ?? path.resolve(here, "../web");
  if (fs.existsSync(path.join(webDir, "index.html"))) {
    await app.register(fastifyStatic, { root: webDir, prefix: "/", index: ["index.html"] });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) return reply.status(404).send({ error: "Not found" });
      return reply.type("text/html").sendFile("index.html");
    });
  }

  return { app, engine };
}

function idParam(req: FastifyRequest): number {
  const id = Number((req.params as { id: string }).id);
  if (!Number.isInteger(id) || id <= 0) throw new EngineError(400, "Bad id.");
  return id;
}

function publicSession(s: {
  id: number;
  kidIds: number[];
  persona: string;
  mode: string;
  topic: Parameters<typeof topicTitle>[0];
  state: { sides?: { kidId: number; side: string }[]; rope?: number; voice?: { accent: string; gender: string; age: string } };
  startedAt: Date;
  endedAt: Date | null;
}) {
  const topic =
    s.topic.kind === "headline"
      ? { kind: s.topic.kind, text: s.topic.text, source: s.topic.source }
      : s.topic.kind === "opinion"
        ? { kind: s.topic.kind, title: s.topic.title, sides: s.topic.sides }
        : s.topic;
  return {
    id: s.id,
    kidIds: s.kidIds,
    persona: s.persona,
    mode: s.mode,
    topic,
    title: topicTitle(s.topic),
    coach: coachName(s as never),
    sides: s.state.sides ?? null,
    rope: s.state.rope ?? 0,
    voice: s.state.voice ? { accent: s.state.voice.accent, gender: s.state.voice.gender, age: s.state.voice.age } : null,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
  };
}

/**
 * Streams engine events as newline-delimited JSON. Errors raised before the
 * first event become a normal JSON error response with the right status.
 */
async function streamEvents(reply: FastifyReply, run: (sink: Sink) => Promise<void>): Promise<void> {
  let started = false;
  const write = (e: TurnEvent) => {
    if (!started) {
      started = true;
      reply.hijack();
      reply.raw.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        "X-Content-Type-Options": "nosniff",
      });
    }
    reply.raw.write(JSON.stringify(e) + "\n");
  };
  try {
    await run(write);
  } catch (err) {
    if (!started) throw err;
    const message = err instanceof EngineError ? err.message : "Something went wrong. Try again.";
    reply.log.error(err);
    write({ type: "error", message });
  }
  if (started) reply.raw.end();
}
