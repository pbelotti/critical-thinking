import { describe, expect, it } from "vitest";
import { STARTER_FALLACIES } from "../src/server/coach/content/fallacies.js";
import { STARTER_HEADLINES } from "../src/server/coach/content/headlines.js";
import { STARTER_TOPICS } from "../src/server/coach/content/topics.js";
import { MODES, MODE_IDS, type SessionTopic, type StageContext } from "../src/server/coach/modes.js";
import { PERSONA_IDS, personaAllowed } from "../src/server/coach/personas.js";
import { buildMessages, buildStepInstruction, buildSystemPrompt, START_MESSAGE } from "../src/server/coach/prompt.js";
import { SentenceSplitter } from "../src/server/coach/sentences.js";

describe("SentenceSplitter", () => {
  it("emits sentences as soon as they end", () => {
    const s = new SentenceSplitter();
    expect(s.push("Hello there, my friend. How ")).toEqual(["Hello there, my friend."]);
    expect(s.push("are you today? I")).toEqual(["How are you today?"]);
    expect(s.flush()).toBe("I");
  });
  it("merges very short fragments into the next sentence", () => {
    const s = new SentenceSplitter();
    expect(s.push("Hmm. ")).toEqual([]);
    expect(s.push("That is a good point! ")).toEqual(["Hmm. That is a good point!"]);
  });
  it("handles quotes after punctuation", () => {
    const s = new SentenceSplitter();
    expect(s.push('He said "it works." Then he walked away. ')).toEqual(['He said "it works."', "Then he walked away."]);
  });
});

describe("content libraries", () => {
  it("has the planned amount of starter content", () => {
    expect(STARTER_TOPICS.length).toBeGreaterThanOrEqual(30);
    expect(STARTER_FALLACIES).toHaveLength(11);
    expect(STARTER_FALLACIES.filter((f) => f.level === "all")).toHaveLength(6);
    expect(STARTER_HEADLINES.length).toBeGreaterThanOrEqual(25);
  });
  it("uses unique keys", () => {
    const keys = [...STARTER_TOPICS, ...STARTER_FALLACIES, ...STARTER_HEADLINES].map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("puts ethics topics behind the older level", () => {
    expect(STARTER_TOPICS.filter((t) => t.category === "Ethics").every((t) => t.level === "older")).toBe(true);
  });
});

describe("personas", () => {
  it("locks the Devil's Advocate for younger kids by default", () => {
    expect(personaAllowed("devils_advocate", "younger", [])).toBe(false);
    expect(personaAllowed("devils_advocate", "younger", ["devils_advocate"])).toBe(true);
    expect(personaAllowed("devils_advocate", "older", [])).toBe(true);
  });
});

describe("prompts", () => {
  const topics: Record<SessionTopic["kind"], SessionTopic> = {
    opinion: { kind: "opinion", title: "Is Pluto a planet?", sides: ["Yes", "No"] },
    subject: { kind: "subject", title: "fractions" },
    headline: { kind: "headline", text: "9 out of 10 dentists...", source: "An ad", notes: "SECRET NOTES" },
    none: { kind: "none" },
    philosopher: { kind: "philosopher", philosopherId: "socrates", questionId: null, question: "Should kids get phones?", level: 1 },
  };
  const kids = [{ id: 1, name: "Ana" }, { id: 2, name: "Leo" }];

  it("builds a system prompt and every step for all 24 combinations and both levels", () => {
    for (const persona of PERSONA_IDS) {
      for (const mode of MODE_IDS) {
        for (const level of ["younger", "older"] as const) {
          const m = MODES[mode];
          const k = kids.slice(0, m.kidCount);
          const system = buildSystemPrompt({ persona, mode, level, kids: k });
          expect(system).toContain("Core rules");
          expect(system).toContain(m.name);
          m.stages.forEach((stage, i) => {
            const ctx: StageContext = {
              level,
              kids: k,
              topic: topics[m.topicKind],
              turnInStage: 1,
              stageTurns: stage.turns(level),
              fallacy: STARTER_FALLACIES[0],
              previousFallacy: STARTER_FALLACIES[1],
              nextSpeaker: k[0],
              sides: k.map((kid, j) => ({ kid, side: j ? "No" : "Yes" })),
              scores: [],
            };
            const step = buildStepInstruction(mode, i, ctx);
            expect(step.startsWith(`CURRENT STEP (${stage.label})`)).toBe(true);
            expect(step).not.toContain("undefined");
          });
        }
      }
    }
  });

  it("tells the coach the headline notes are not to be read aloud", () => {
    const step = buildStepInstruction("headline_check", 0, { level: "older", kids: [kids[0]], topic: topics.headline, turnInStage: 0, stageTurns: 1 });
    expect(step).toContain("never read these out");
  });

  it("starts history with a user message and labels speakers in dinner mode", () => {
    const msgs = buildMessages(
      [
        { role: "coach", text: "Welcome!" },
        { role: "kid", text: "Hi", speakerName: "Ana" },
      ],
      true,
    );
    expect(msgs[0]).toEqual({ role: "user", content: START_MESSAGE });
    expect(msgs[2]).toEqual({ role: "user", content: "[Ana]: Hi" });
  });
});

describe("voice catalog", async () => {
  const { VoiceCatalog, parseVoiceList, PREMADE_VOICES } = await import("../src/server/coach/voices.js");

  it("parses ElevenLabs voice labels and skips unusable voices", () => {
    const list = parseVoiceList({
      voices: [
        { voice_id: "aaaaaaaaaaaaaaaaaaaa", name: "A", labels: { accent: "British", gender: "female", age: "young" } },
        { voice_id: "bbbbbbbbbbbbbbbbbbbb", name: "B", labels: { accent: "swedish", gender: "female" } },
        { voice_id: "cccccccccccccccccccc", name: "C", labels: { accent: "american", gender: "neutral" } },
        { voice_id: "dddddddddddddddddddd", name: "D", labels: { accent: "en-au", gender: "male", age: "middle aged" } },
      ],
    });
    expect(list.map((v) => [v.name, v.accent, v.gender, v.age])).toEqual([
      ["A", "british", "female", "young"],
      ["D", "australian", "male", "middle_aged"],
    ]);
  });

  it("matches gender first, then accent, then age", () => {
    const c = new VoiceCatalog();
    expect(c.pick({ accent: "american", gender: "male", age: "teen" }, "skeptic")).toMatchObject({ gender: "male", accent: "american", age: "young" });
    expect(c.pick({ accent: "british", gender: "male", age: "adult" }, "skeptic")).toMatchObject({ gender: "male", accent: "british", age: "middle_aged" });
    // No Australian female in the built-in list: keep female, change accent.
    expect(c.pick({ accent: "australian", gender: "female", age: "adult" }, "skeptic").gender).toBe("female");
    expect(c.exact({ accent: "australian", gender: "female", age: "adult" })).toBe(false);
    expect(c.accents().map((a) => a.id)).toEqual(["american", "british", "australian"]);
    expect(PREMADE_VOICES.length).toBeGreaterThan(10);
  });

  it("gives different coaches different voices when several match", () => {
    const c = new VoiceCatalog();
    const ids = new Set(["skeptic", "detective", "time_traveler", "devils_advocate"].map((p) => c.pick({ accent: "american", gender: "male", age: "adult" }, p).id));
    expect(ids.size).toBeGreaterThan(1);
  });
});

describe("philosopher content", async () => {
  const { PHILOSOPHERS } = await import("../src/server/coach/philosophers.js");
  const { VOICE_ARCHETYPES } = await import("../src/server/coach/philosopher-voices.js");
  const voiceKeys = new Set(VOICE_ARCHETYPES.map((a) => a.key));
  const enums: Record<string, string[]> = {
    skin: ["pale", "fair", "tan", "olive", "brown", "dark"],
    hair: ["bald", "bald_fringe", "receding", "short", "side_part", "messy", "curly", "afro", "long", "wavy_long", "wig", "topknot", "bob", "updo", "pulled_back"],
    hairColor: ["white", "grey", "black", "brown", "blond", "red", "auburn"],
    beard: ["none", "full", "long", "bushy", "short", "goatee", "mustache", "walrus", "wispy", "sideburns", "stubble"],
    glasses: ["none", "round", "square", "thick"],
    hat: ["none", "laurel", "scholar", "turban", "beret", "hood", "flat_cap", "skullcap", "headwrap"],
    outfit: ["toga", "robe", "cross_robe", "monk", "ruff", "coat", "suit", "turtleneck", "shirt", "dress", "sweater"],
    nose: ["normal", "big", "snub", "long"],
    brows: ["normal", "bushy", "thin"],
    extra: ["none", "scroll", "quill", "bowtie", "tie"],
    face: ["man", "woman"],
  };

  it("has a big roster with valid, unique entries", () => {
    expect(PHILOSOPHERS.length).toBeGreaterThanOrEqual(100);
    const ids = new Set<string>();
    const qids = new Set<string>();
    for (const p of PHILOSOPHERS) {
      expect(ids.has(p.id), p.id).toBe(false);
      ids.add(p.id);
      expect(voiceKeys.has(p.voice), `${p.id} voice ${p.voice}`).toBe(true);
      for (const [field, allowed] of Object.entries(enums)) {
        const v = (p.look as unknown as Record<string, string | undefined>)[field];
        if (v !== undefined) expect(allowed, `${p.id} look.${field}=${v}`).toContain(v);
      }
      expect(["Ancient", "Medieval", "Renaissance", "Enlightenment", "1800s", "1900s", "Today"]).toContain(p.era);
      expect(p.questions.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.questions.some((q) => q.level <= 2), `${p.id} needs a level 1 or 2 question`).toBe(true);
      for (const q of p.questions) {
        expect(qids.has(q.id), q.id).toBe(false);
        qids.add(q.id);
        expect([1, 2, 3]).toContain(q.level);
        expect(q.question.trim(), q.id).toMatch(/\?["'”’]?$/);
        for (const f of [q.position, q.argument, q.objection]) expect(f.length, q.id).toBeGreaterThan(10);
      }
    }
  });

  it("covers the key names and all three levels", async () => {
    const ids = new Set(PHILOSOPHERS.map((p) => p.id));
    for (const id of ["socrates", "plato", "aristotle", "confucius", "descartes", "kant", "nietzsche", "simone_de_beauvoir", "peter_singer"]) {
      expect([...ids].some((x) => x.includes(id.split("_").pop()!)), id).toBe(true);
    }
    for (const level of [1, 2, 3]) expect(PHILOSOPHERS.flatMap((p) => p.questions).some((q) => q.level === level)).toBe(true);
  });
});

describe("arena map content", async () => {
  const { PHILOSOPHERS } = await import("../src/server/coach/philosophers.js");
  const { QUESTION_TAGS, CLUSTERS, LINKS, TOPIC_IDS } = await import("../src/server/coach/philosophy-map.js");
  const qids = PHILOSOPHERS.flatMap((p) => p.questions.map((q) => ({ id: q.id, ph: p.id })));
  const ids = new Set(PHILOSOPHERS.map((p) => p.id));

  it("tags every question with a topic and a short stance", () => {
    for (const { id } of qids) {
      const t = QUESTION_TAGS[id];
      expect(t, id).toBeTruthy();
      expect(TOPIC_IDS, id).toContain(t.topic);
      expect(t.stance.split(" ").length, id).toBeLessThanOrEqual(4);
    }
    expect(Object.keys(QUESTION_TAGS).length).toBe(qids.length);
    for (const topic of TOPIC_IDS) expect(qids.filter((q) => QUESTION_TAGS[q.id].topic === topic).length, topic).toBeGreaterThanOrEqual(8);
  });

  it("clusters group different philosophers on the same topic", () => {
    for (const c of CLUSTERS) {
      const members = qids.filter((q) => QUESTION_TAGS[q.id].cluster === c.id);
      expect(new Set(members.map((m) => m.ph)).size, c.id).toBeGreaterThanOrEqual(2);
      expect(members.every((m) => QUESTION_TAGS[m.id].topic === c.topic), c.id).toBe(true);
    }
    for (const t of Object.values(QUESTION_TAGS)) if (t.cluster) expect(CLUSTERS.some((c) => c.id === t.cluster), t.cluster).toBe(true);
  });

  it("links connect real philosophers", () => {
    expect(LINKS.length).toBeGreaterThanOrEqual(40);
    const seen = new Set<string>();
    for (const l of LINKS) {
      expect(ids.has(l.from) && ids.has(l.to), `${l.from}->${l.to}`).toBe(true);
      expect(l.from).not.toBe(l.to);
      const key = `${l.from}>${l.to}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  });
});

describe("teen slang by accent", async () => {
  const { teenStyle, TEEN_SLANG } = await import("../src/server/coach/prompt.js");
  const { ACCENTS, previewLine } = await import("../src/server/coach/voices.js");
  it("uses local slang and keeps American slang out of other accents", () => {
    expect(teenStyle("american")).toContain("lowkey");
    for (const a of ACCENTS.filter((x) => x.id !== "american")) {
      expect(TEEN_SLANG[a.id], a.id).toBeTruthy();
      const style = teenStyle(a.id);
      expect(style.split("Never use")[0], a.id).not.toMatch(/lowkey|no cap/);
      expect(style, a.id).toMatch(/Never use .*lowkey/);
      for (const persona of ["skeptic", "detective", "time_traveler", "devils_advocate"] as const) {
        expect(previewLine(persona, { accent: a.id, age: "teen" }), `${a.id} ${persona}`).not.toMatch(/lowkey|no cap|real talk|\bbet\b/i);
      }
    }
    expect(teenStyle("british")).toContain("innit");
    expect(teenStyle("australian")).toContain("heaps");
  });
});
