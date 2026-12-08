import type { Config } from "../config.js";
import type { LlmProvider } from "../providers/llm.js";
import type { TtsProvider } from "../providers/speech.js";
import type { Kid, SessionRow, SessionState, SessionSummary, Store, TurnRow } from "../store.js";
import type { Fallacy } from "./content/fallacies.js";
import { MODES, type DinnerScore, type KidRef, type ModeId, type SessionTopic, type StageContext } from "./modes.js";
import { PERSONAS, personaAllowed, type Level, type PersonaId } from "./personas.js";
import { buildMessages, buildStepInstruction, buildSystemPrompt } from "./prompt.js";
import { checkContent, checkSafety, PAUSE_FLAGS, PAUSE_MESSAGE, type SafetyResult } from "./safety.js";
import { applyCall, judgeTurn, MOVE_LABELS, type RefereeMove } from "./referee.js";
import { SentenceSplitter } from "./sentences.js";
import { VoiceCatalog, type VoicePrefs } from "./voices.js";
import { getPhilosopher } from "./philosophers.js";
import type { PhilosopherVoices } from "./philosopher-voices.js";

export type TurnEvent =
  | { type: "kid"; text: string; speakerKidId: number }
  | { type: "delta"; text: string }
  | { type: "audio"; seq: number; data: string }
  | { type: "paused"; text: string }
  | { type: "referee"; pull: string; points: number; move: RefereeMove; label: string; comment: string; rope: number; delta: number }
  | { type: "done"; ended: boolean; stage: StageInfo; nextSpeakerId: number | null; text: string; rope: number }
  | { type: "error"; message: string };

export interface StageInfo {
  id: string;
  label: string;
  index: number;
  count: number;
}

export type Sink = (event: TurnEvent) => void;

export class EngineError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface Logger {
  info: (obj: unknown, msg?: string) => void;
  warn: (obj: unknown, msg?: string) => void;
  error: (obj: unknown, msg?: string) => void;
}

export interface EngineDeps {
  store: Store;
  llm: LlmProvider;
  tts: TtsProvider | null;
  cfg: Config;
  log: Logger;
  voices?: VoiceCatalog;
  philosopherVoices?: PhilosopherVoices;
}

export interface NewSession {
  kidIds: number[];
  persona: PersonaId | "philosopher";
  mode: ModeId;
  topic:
    | { contentId: number }
    | { subject: string }
    | { none: true }
    | { philosopherId: string; questionId?: string; question?: string; level?: 1 | 2 | 3 };
  voice?: VoicePrefs;
}

const SAFETY_TIMEOUT_MS = 6000;
const REFEREE_TIMEOUT_MS = 9000;

export function levelOf(kids: Pick<Kid, "level">[]): Level {
  return kids.some((k) => k.level === "younger") ? "younger" : "older";
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Buffers events until a safety decision is made; drops them if the decision is "pause". */
class Gate {
  private queue: TurnEvent[] = [];
  private state: "waiting" | "open" | "closed" = "waiting";
  constructor(private sink: Sink, openNow = false) {
    if (openNow) this.state = "open";
  }
  emit(e: TurnEvent) {
    if (this.state === "open") this.sink(e);
    else if (this.state === "waiting") this.queue.push(e);
  }
  open() {
    if (this.state !== "waiting") return;
    this.state = "open";
    for (const e of this.queue) this.sink(e);
    this.queue = [];
  }
  close() {
    this.state = "closed";
    this.queue = [];
  }
}

export class Engine {
  private busy = new Set<number>();
  /** Background jobs (summaries), exposed so tests can wait for them. */
  public background: Promise<unknown>[] = [];

  constructor(private deps: EngineDeps) {}

  // ---------- session creation ----------
  async createSession(input: NewSession): Promise<SessionRow> {
    const { store, cfg, llm } = this.deps;
    const mode = MODES[input.mode];
    const kidIds = [...new Set(input.kidIds)];
    if (kidIds.length !== mode.kidCount) {
      throw new EngineError(400, mode.kidCount === 2 ? "Dinner-table mode needs two different kids." : "Pick one kid for this activity.");
    }
    const kids = await store.getKids(kidIds);
    if (kids.length !== kidIds.length) throw new EngineError(404, "Kid profile not found.");
    const level = levelOf(kids);
    const philosopherMode = input.mode === "philosopher_arena";
    if (!philosopherMode && input.persona === "philosopher") throw new EngineError(400, "Pick a coach.");
    for (const kid of kids) {
      if (!philosopherMode && !personaAllowed(input.persona as PersonaId, kid.level, kid.unlockedPersonas, kid.lockedPersonas)) {
        throw new EngineError(403, `${PERSONAS[input.persona as PersonaId].name} is locked for ${kid.name}. A parent can unlock it.`);
      }
      const used = await store.minutesUsedToday(kid.id, cfg.sessionMinutes);
      if (used >= kid.dailyMinutesCap) {
        throw new EngineError(403, `${kid.name} has used today's ${kid.dailyMinutesCap} minutes. Come back tomorrow!`);
      }
    }

    const topic = await this.resolveTopic(input, mode.topicKind, level, llm);
    const state: SessionState = { stageIndex: 0, turnInStage: 0, kidTurnCounts: {} };
    if (input.mode === "spot_trick") {
      const pool = shuffle(await store.fallacies(level));
      state.fallacyKeys = pool.slice(0, MODES.spot_trick.stages[0].turns(level) + 1).map((f) => f.key);
    }
    if (input.mode === "dinner_table" && topic.kind === "opinion") {
      const order = shuffle(kids);
      const sides = shuffle([topic.sides[0], topic.sides[1]]);
      state.sides = order.map((k, i) => ({ kidId: k.id, side: sides[i] }));
    }
    const catalog = this.deps.voices ?? new VoiceCatalog();
    if (topic.kind === "philosopher") {
      const p = getPhilosopher(topic.philosopherId)!;
      const fixed = this.deps.philosopherVoices?.voiceFor(p.voice, catalog) ?? { voiceId: catalog.pick({ accent: "british", gender: p.look.face === "woman" ? "female" : "male", age: "adult" }, p.id).id };
      state.voice = { accent: p.voice, gender: p.look.face === "woman" ? "female" : "male", age: "adult", voiceId: fixed.voiceId };
    } else if (input.voice) {
      state.voice = { ...input.voice, voiceId: catalog.pick(input.voice, input.persona).id };
    }
    return store.createSession({ kidIds, persona: philosopherMode ? ("philosopher" as PersonaId) : (input.persona as PersonaId), mode: input.mode, topic, state });
  }

  private async resolveTopic(input: NewSession, kind: SessionTopic["kind"], level: Level, llm: LlmProvider): Promise<SessionTopic> {
    if (kind === "none") return { kind: "none" };
    if (kind === "philosopher") {
      if (!("philosopherId" in input.topic)) throw new EngineError(400, "Pick a philosopher.");
      const p = getPhilosopher(input.topic.philosopherId);
      if (!p) throw new EngineError(400, "That philosopher isn't available.");
      if (input.topic.questionId) {
        const q = p.questions.find((x) => x.id === (input.topic as { questionId: string }).questionId);
        if (!q) throw new EngineError(400, "Pick one of the questions.");
        return { kind: "philosopher", philosopherId: p.id, questionId: q.id, question: q.question, level: q.level };
      }
      const own = (input.topic.question ?? "").trim();
      if (own.length < 5 || own.length > 200) throw new EngineError(400, "Ask your question in a few words.");
      const check = await checkContent(llm, own, level === "older" ? "older" : "all").catch(() => ({ allowed: true, reason: "" }));
      if (!check.allowed) throw new EngineError(400, "Let's pick a different question for this debate.");
      return { kind: "philosopher", philosopherId: p.id, questionId: null, question: own, level: input.topic.level ?? 1 };
    }
    if (kind === "subject") {
      const subject = "subject" in input.topic ? input.topic.subject.trim() : "";
      if (subject.length < 2 || subject.length > 120) throw new EngineError(400, "Tell me what you learned in a few words.");
      const check = await checkContent(llm, subject, level === "older" ? "older" : "all").catch(() => ({ allowed: true, reason: "" }));
      if (!check.allowed) throw new EngineError(400, "Let's pick a different subject to teach.");
      return { kind: "subject", title: subject };
    }
    if (!("contentId" in input.topic)) throw new EngineError(400, "Pick a topic card.");
    const row = await this.deps.store.getContent(input.topic.contentId);
    const wantType = kind === "opinion" ? "topic" : "headline";
    if (!row || row.type !== wantType || !row.approved) throw new EngineError(400, "That card isn't available.");
    if (row.level === "older" && level === "younger") throw new EngineError(403, "That card is for older kids.");
    if (kind === "opinion") {
      const b = row.body as { title: string; sides: [string, string] };
      return { kind: "opinion", key: row.key ?? undefined, title: b.title, sides: b.sides };
    }
    const b = row.body as { text: string; source: string; notes?: string };
    return { kind: "headline", key: row.key ?? undefined, text: b.text, source: b.source, notes: b.notes ?? "" };
  }

  // ---------- turns ----------
  async start(sessionId: number, sink: Sink): Promise<void> {
    await this.withLock(sessionId, async () => {
      const session = await this.mustGetOpen(sessionId);
      const turns = await this.deps.store.listTurns(sessionId);
      if (turns.length > 0) throw new EngineError(409, "This session already started.");
      await this.coachTurn(session, sink, Date.now(), new Gate(sink, true));
    });
  }

  async kidTurn(sessionId: number, input: { text: string; speakerKidId?: number; sttMs?: number | null }, sink: Sink): Promise<void> {
    await this.withLock(sessionId, async () => {
      const t0 = Date.now() - (input.sttMs ?? 0);
      const { store, llm, log } = this.deps;
      const session = await this.mustGetOpen(sessionId);
      const text = input.text.trim().slice(0, 2000);
      if (!text) throw new EngineError(400, "I didn't catch that. Try again?");
      const kids = await store.getKids(session.kidIds);
      const level = levelOf(kids);
      const state: SessionState = { ...session.state, kidTurnCounts: { ...(session.state.kidTurnCounts ?? {}) } };
      const speakerKidId =
        input.speakerKidId && session.kidIds.includes(input.speakerKidId)
          ? input.speakerKidId
          : (this.nextSpeaker(session, kids, state)?.id ?? session.kidIds[0]);

      sink({ type: "kid", text, speakerKidId });
      const mode = MODES[session.mode];
      const previous = await store.listTurns(sessionId);
      const coachLine = [...previous].reverse().find((t) => t.role === "coach")?.text ?? "";
      const stageBefore = mode.stages[state.stageIndex];
      const kidTurn = await store.addTurn({
        sessionId,
        role: "kid",
        speakerKidId,
        text,
        stage: stageBefore.id,
        sttMs: input.sttMs ?? null,
      });

      const safetyPromise: Promise<SafetyResult> = Promise.race([
        checkSafety(llm, text),
        new Promise<SafetyResult>((resolve) => setTimeout(() => resolve({ flag: "none", note: "safety check timed out" }), SAFETY_TIMEOUT_MS)),
      ]).catch((err) => {
        log.warn({ err: String(err) }, "safety check failed");
        return { flag: "none" as const, note: "safety check failed" };
      });

      // Advance the activity.
      state.kidTurnCounts![String(speakerKidId)] = (state.kidTurnCounts![String(speakerKidId)] ?? 0) + 1;
      state.lastSpeakerId = speakerKidId;
      state.turnInStage += 1;
      if (state.turnInStage >= stageBefore.turns(level)) {
        state.stageIndex = Math.min(state.stageIndex + 1, mode.stages.length - 1);
        state.turnInStage = 0;
      }
      const elapsedMin = (Date.now() - new Date(session.startedAt).getTime()) / 60000;
      if (elapsedMin >= this.deps.cfg.sessionMinutes && state.stageIndex < mode.stages.length - 1) {
        state.stageIndex = mode.stages.length - 1;
        state.turnInStage = 0;
        state.timeUp = true;
      }
      await store.updateSessionState(sessionId, state);
      const updated: SessionRow = { ...session, state };

      // The independent referee judges this exchange in parallel with the coach's reply.
      const speaker = kids.find((k) => k.id === speakerKidId)!;
      const sidesRefs = (state.sides ?? [])
        .map((sd) => ({ kid: kids.find((k) => k.id === sd.kidId)!, side: sd.side }))
        .filter((sd) => sd.kid)
        .map((sd) => ({ kid: toRef(sd.kid), side: sd.side }));
      const refereeCall = Promise.race([
        judgeTurn(llm, { mode: session.mode, topic: session.topic, kids: kids.map(toRef), speaker: toRef(speaker), coachLine, kidText: text, sides: sidesRefs }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), REFEREE_TIMEOUT_MS)),
      ]).catch((err) => {
        log.warn({ err: String(err) }, "referee failed");
        return null;
      });

      const gate = new Gate(sink);
      const abort = new AbortController();
      let paused = false;
      const decision = safetyPromise.then(async (result) => {
        await store.updateTurnSafety(kidTurn.id, result);
        if (result.flag !== "none") await store.flagSession(sessionId);
        if (PAUSE_FLAGS.includes(result.flag)) {
          paused = true;
          gate.close();
          abort.abort();
        } else {
          gate.open();
        }
      });

      // Dinner-table scores need the whole debate, so they are computed before the recap.
      const isFinal = mode.stages[state.stageIndex].turns(level) === 0;
      if (isFinal && session.mode === "dinner_table") {
        await decision;
        if (!paused) await this.scoreDebate(updated, kids);
      }

      let refereeDone: Promise<void> | null = null;
      const emitReferee = () => {
        refereeDone ??= (async () => {
          const call = await refereeCall;
          if (!call || abort.signal.aborted) return;
          const positive = session.mode === "dinner_table" ? call.pull === String(state.sides?.[0]?.kidId) : call.pull === "kid";
          const { rope, delta } = applyCall(state.rope ?? 0, positive, call.points);
          state.rope = rope;
          await store.setRope(sessionId, rope);
          await store.updateTurnReferee(kidTurn.id, { ...call, rope, delta });
          gate.emit({ type: "referee", ...call, label: MOVE_LABELS[call.move], rope, delta });
        })().catch((err) => log.warn({ err: String(err) }, "referee update failed"));
        return refereeDone;
      };
      void refereeCall.then(() => emitReferee());

      try {
        await this.coachTurn(updated, sink, t0, gate, abort.signal, emitReferee);
      } catch (err) {
        if (!abort.signal.aborted) throw err;
      }
      await decision;
      if (paused) await this.pauseSession(sessionId, sink);
    });
  }

  /** Jumps straight to the recap (the kid pressed "Finish"). */
  async finish(sessionId: number, sink: Sink): Promise<void> {
    await this.withLock(sessionId, async () => {
      const session = await this.mustGetOpen(sessionId);
      const kids = await this.deps.store.getKids(session.kidIds);
      const mode = MODES[session.mode];
      const turns = await this.deps.store.listTurns(sessionId);
      if (!turns.some((t) => t.role === "kid")) {
        await this.endAndSummarize(sessionId);
        sink({ type: "done", ended: true, stage: this.stageInfo(session.mode, mode.stages.length - 1), nextSpeakerId: null, text: "", rope: session.state.rope ?? 0 });
        return;
      }
      const state: SessionState = { ...session.state, stageIndex: mode.stages.length - 1, turnInStage: 0 };
      await this.deps.store.updateSessionState(sessionId, state);
      const updated = { ...session, state };
      if (session.mode === "dinner_table") await this.scoreDebate(updated, kids);
      await this.coachTurn(updated, sink, Date.now(), new Gate(sink, true));
    });
  }

  private async pauseSession(sessionId: number, sink: Sink): Promise<void> {
    const { store, tts, log } = this.deps;
    sink({ type: "paused", text: PAUSE_MESSAGE });
    if (tts) {
      try {
        const audio = await tts.synthesize(PAUSE_MESSAGE, "skeptic");
        sink({ type: "audio", seq: 0, data: audio.toString("base64") });
      } catch (err) {
        log.warn({ err: String(err) }, "tts failed for pause message");
      }
    }
    await store.addTurn({ sessionId, role: "coach", text: PAUSE_MESSAGE, stage: "paused" });
    await this.endAndSummarize(sessionId);
    const session = await store.getSession(sessionId);
    sink({ type: "done", ended: true, stage: this.stageInfo(session!.mode, session!.state.stageIndex), nextSpeakerId: null, text: PAUSE_MESSAGE, rope: session!.state.rope ?? 0 });
  }

  private async coachTurn(
    session: SessionRow,
    sink: Sink,
    t0: number,
    gate: Gate,
    signal?: AbortSignal,
    beforeDone?: () => Promise<void>,
  ): Promise<void> {
    const { store, llm, tts, log } = this.deps;
    const kids = await store.getKids(session.kidIds);
    const level = levelOf(kids);
    const mode = MODES[session.mode];
    const stage = mode.stages[session.state.stageIndex];
    const history = await store.listTurns(session.id);
    const ctx = await this.buildContext(session, kids, history);
    const system = buildSystemPrompt({
      persona: session.persona,
      mode: session.mode,
      level,
      kids: kids.map(toRef),
      voice: session.topic.kind === "philosopher" ? undefined : session.state.voice,
      philosopherId: session.topic.kind === "philosopher" ? session.topic.philosopherId : undefined,
    });
    const step = buildStepInstruction(session.mode, session.state.stageIndex, ctx);
    const names = new Map(kids.map((k) => [k.id, k.name]));
    const messages = buildMessages(
      history.map((t) => ({ role: t.role, text: t.text, speakerName: t.speakerKidId ? names.get(t.speakerKidId) : undefined })),
      mode.kidCount > 1,
    );

    let firstTokenAt: number | null = null;
    let firstAudioAt: number | null = null;
    let seq = 0;
    let audioChain: Promise<void> = Promise.resolve();
    const splitter = new SentenceSplitter();
    const speak = (sentence: string) => {
      if (!tts || !sentence.trim()) return;
      const mySeq = seq++;
      const audio = tts.synthesize(sentence, session.state.voice?.voiceId ?? session.persona).catch((err) => {
        log.warn({ err: String(err) }, "tts failed");
        return null;
      });
      audioChain = audioChain.then(async () => {
        const buf = await audio;
        if (!buf || signal?.aborted) return;
        firstAudioAt ??= Date.now();
        gate.emit({ type: "audio", seq: mySeq, data: buf.toString("base64") });
      });
    };

    const result = await llm.streamReply({ system, step, messages, signal }, (delta) => {
      firstTokenAt ??= Date.now();
      gate.emit({ type: "delta", text: delta });
      for (const s of splitter.push(delta)) speak(s);
    });
    // On a refusal the streamed text (if any) is replaced by a safe fallback reply;
    // the browser always shows the final text from the "done" event.
    if (result.refused) speak(result.text);
    else speak(splitter.flush());
    await audioChain;
    if (signal?.aborted) return;

    await store.addTurn({
      sessionId: session.id,
      role: "coach",
      text: result.text,
      stage: stage.id,
      llmFirstTokenMs: firstTokenAt ? firstTokenAt - t0 : null,
      ttsFirstAudioMs: firstAudioAt ? firstAudioAt - t0 : null,
    });

    if (beforeDone) await beforeDone();
    const ended = stage.turns(level) === 0;
    if (ended) await this.endAndSummarize(session.id);
    const next = ended ? null : this.nextSpeaker(session, kids, session.state);
    gate.emit({
      type: "done",
      ended,
      stage: this.stageInfo(session.mode, session.state.stageIndex),
      nextSpeakerId: next?.id ?? null,
      text: result.text,
      rope: session.state.rope ?? 0,
    });
  }

  private async buildContext(session: SessionRow, kids: Kid[], history: TurnRow[]): Promise<StageContext> {
    const level = levelOf(kids);
    const mode = MODES[session.mode];
    const stage = mode.stages[session.state.stageIndex];
    const ctx: StageContext = {
      level,
      kids: kids.map(toRef),
      topic: session.topic,
      turnInStage: session.state.turnInStage,
      stageTurns: stage.turns(level),
      timeUp: session.state.timeUp,
    };
    if (session.mode === "spot_trick") {
      const fallacies: Fallacy[] = await this.deps.store.fallaciesByKeys(session.state.fallacyKeys ?? []);
      const answered = history.filter((t) => t.role === "kid").length;
      ctx.fallacy = fallacies[answered];
      ctx.previousFallacy = answered > 0 ? fallacies[answered - 1] : undefined;
    }
    if (session.mode === "dinner_table") {
      const byId = new Map(kids.map((k) => [k.id, k]));
      ctx.sides = (session.state.sides ?? [])
        .filter((s) => byId.has(s.kidId))
        .map((s) => ({ kid: toRef(byId.get(s.kidId)!), side: s.side }));
      const next = this.nextSpeaker(session, kids, session.state);
      ctx.nextSpeaker = next ? toRef(next) : undefined;
      ctx.scores = session.scores ?? undefined;
    }
    return ctx;
  }

  /** Dinner-table: the kid with fewer turns goes next; on a tie, whoever didn't speak last. */
  nextSpeaker(session: Pick<SessionRow, "kidIds" | "mode">, kids: Kid[], state: SessionState): Kid | null {
    if (session.mode !== "dinner_table") return kids[0] ?? null;
    const order = (state.sides ?? []).map((s) => s.kidId);
    const ordered = order.length ? order.map((id) => kids.find((k) => k.id === id)!).filter(Boolean) : kids;
    const counts = state.kidTurnCounts ?? {};
    const [a, b] = ordered;
    if (!a || !b) return a ?? null;
    const ca = counts[String(a.id)] ?? 0;
    const cb = counts[String(b.id)] ?? 0;
    if (ca !== cb) return ca < cb ? a : b;
    if (state.lastSpeakerId === a.id) return b;
    if (state.lastSpeakerId === b.id) return a;
    return a;
  }

  private stageInfo(mode: ModeId, index: number): StageInfo {
    const stages = MODES[mode].stages;
    const s = stages[index];
    return { id: s.id, label: s.label, index, count: stages.length };
  }

  // ---------- summaries & scores ----------
  private async endAndSummarize(sessionId: number): Promise<void> {
    await this.deps.store.endSession(sessionId);
    const job = this.summarize(sessionId).catch((err) => this.deps.log.error({ err: String(err) }, "summary failed"));
    this.background.push(job);
  }

  async summarize(sessionId: number): Promise<void> {
    const { store, llm } = this.deps;
    const session = await store.getSession(sessionId);
    if (!session) return;
    const kids = await store.getKids(session.kidIds);
    const turns = await store.listTurns(sessionId);
    if (!turns.some((t) => t.role === "kid")) return;
    const transcript = formatTranscript(turns, kids);
    const summary = await llm.json<SessionSummary>({
      system:
        "You write short, warm summaries for a parent about their child's critical-thinking practice session. Focus on reasoning skills, not on which opinion the child holds. Use the child's first name. Never include personal details beyond the first name.",
      prompt: `Activity: ${MODES[session.mode].name} with ${coachName(session)}. Topic: ${topicTitle(session.topic)}.\n\nTranscript:\n${transcript}\n\nWrite: summary (2 to 3 sentences on what they discussed and how they reasoned), strengths (1 to 3 short items), growth (1 to 2 short items to work on), dinnerQuestion (one follow-up question the parent can ask at dinner).`,
      schema: {
        type: "object",
        properties: {
          summary: { type: "string" },
          strengths: { type: "array", items: { type: "string" } },
          growth: { type: "array", items: { type: "string" } },
          dinnerQuestion: { type: "string" },
        },
        required: ["summary", "strengths", "growth", "dinnerQuestion"],
        additionalProperties: false,
      },
    });
    await store.setSummary(sessionId, summary);
  }

  private async scoreDebate(session: SessionRow, kids: Kid[]): Promise<void> {
    const { store, llm, log } = this.deps;
    const turns = await store.listTurns(session.id);
    const transcript = formatTranscript(turns, kids);
    try {
      const out = await llm.json<{ scores: { kidId: number; reasons: number; evidence: number; responded: number; steelman: number; praise: string }[] }>({
        system:
          "You score a friendly kids' debate on reasoning only, never on loudness, length, or who has the 'right' opinion. Each category is an integer from 0 to 5: reasons (gave clear reasons), evidence (used examples or evidence), responded (answered the other kid's points), steelman (fairly stated the other side's best argument). praise is one specific, warm sentence about their best moment.",
        prompt: `Kids: ${kids.map((k) => `${k.name} (kidId ${k.id})`).join(", ")}.\nTopic: ${topicTitle(session.topic)}\n\nTranscript:\n${transcript}`,
        schema: {
          type: "object",
          properties: {
            scores: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  kidId: { type: "integer" },
                  reasons: { type: "integer" },
                  evidence: { type: "integer" },
                  responded: { type: "integer" },
                  steelman: { type: "integer" },
                  praise: { type: "string" },
                },
                required: ["kidId", "reasons", "evidence", "responded", "steelman", "praise"],
                additionalProperties: false,
              },
            },
          },
          required: ["scores"],
          additionalProperties: false,
        },
      });
      const clamp = (n: number) => Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
      const scores: DinnerScore[] = kids.map((k) => {
        const s = out.scores.find((x) => x.kidId === k.id);
        const reasons = clamp(s?.reasons ?? 0);
        const evidence = clamp(s?.evidence ?? 0);
        const responded = clamp(s?.responded ?? 0);
        const steelman = clamp(s?.steelman ?? 0);
        return {
          kidId: k.id,
          name: k.name,
          reasons,
          evidence,
          responded,
          steelman,
          total: reasons + evidence + responded + steelman,
          praise: s?.praise ?? "Great effort in the debate!",
        };
      });
      await store.setScores(session.id, scores);
      session.scores = scores;
    } catch (err) {
      log.warn({ err: String(err) }, "debate scoring failed");
    }
  }

  // ---------- helpers ----------
  private async mustGetOpen(sessionId: number): Promise<SessionRow> {
    const session = await this.deps.store.getSession(sessionId);
    if (!session) throw new EngineError(404, "Session not found.");
    if (session.endedAt) throw new EngineError(409, "This session has ended.");
    return session;
  }

  private async withLock(sessionId: number, fn: () => Promise<void>): Promise<void> {
    if (this.busy.has(sessionId)) throw new EngineError(409, "Still working on the last turn.");
    this.busy.add(sessionId);
    try {
      await fn();
    } finally {
      this.busy.delete(sessionId);
    }
  }
}

function toRef(k: Kid): KidRef {
  return { id: k.id, name: k.name };
}

export function coachName(session: Pick<SessionRow, "persona" | "topic">): string {
  if (session.topic.kind === "philosopher") return getPhilosopher(session.topic.philosopherId)?.name ?? "a philosopher";
  return PERSONAS[session.persona as PersonaId]?.name ?? "the coach";
}

export function topicTitle(topic: SessionTopic): string {
  switch (topic.kind) {
    case "opinion":
      return topic.title;
    case "subject":
      return topic.title;
    case "headline":
      return topic.text;
    case "none":
      return "Spot the trick";
    case "philosopher":
      return topic.question;
  }
}

export function formatTranscript(turns: TurnRow[], kids: Kid[]): string {
  const names = new Map(kids.map((k) => [k.id, k.name]));
  return turns
    .map((t) => `${t.role === "coach" ? "Coach" : (names.get(t.speakerKidId ?? -1) ?? "Kid")}: ${t.text}`)
    .join("\n");
}
