import "./styles.css";
import { ApiError, get, send, stream, type TurnEvent } from "./api";
import { Player, Recorder } from "./audio";
import { renderParent } from "./parent";
import { h, render, toast } from "./dom";
import { buzz, confetti, isMuted, reducedMotion, setMuted, sfx } from "./fx";
import { gameArt, personaArt, svgEl } from "./art";
import { portraitSvg, type Look } from "./portrait";

// ---------- types ----------
interface Me {
  family: boolean;
  parent: boolean;
  features: { voiceInput: boolean; voiceOutput: boolean; practiceRobot: boolean };
}
interface Persona {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
}
interface Mode {
  id: string;
  name: string;
  emoji: string;
  description: string;
  topicKind: "opinion" | "subject" | "headline" | "none";
  kidCount: 1 | 2;
  defaultPersona: string;
}
interface Badge {
  id: string;
  name: string;
  emoji: string;
  description: string;
  earned: boolean;
}
interface Progress {
  xp: number;
  level: number;
  levelName: string;
  xpIntoLevel: number;
  xpForLevel: number;
  streak: number;
  sessions: number;
  badges: Badge[];
}
interface Kid {
  id: number;
  name: string;
  level: "younger" | "older";
  color: string;
  minutesLeft: number;
  personas: string[];
  progress: Progress;
}
interface Card {
  id: number;
  category: string;
  title?: string;
  sides?: [string, string];
  text?: string;
  source?: string;
}
interface Session {
  id: number;
  kidIds: number[];
  persona: string;
  mode: string;
  title: string;
  topic: { kind: string; text?: string; source?: string; title?: string; sides?: [string, string]; philosopherId?: string; question?: string; level?: number };
  sides: { kidId: number; side: string }[] | null;
  rope: number;
  voice: VoicePrefs | null;
}
interface PhilosopherCard {
  id: string;
  name: string;
  years: string;
  born: number;
  place: string;
  era: string;
  idea: string;
  fact: string;
  look: Look;
  questions: { id: string; level: 1 | 2 | 3; question: string; topic?: string; stance?: string; cluster?: string }[];
}
interface VoicePrefs {
  accent: string;
  gender: "female" | "male";
  age: "adult" | "teen";
}
interface VoiceCatalog {
  accents: { id: string; label: string; flag: string }[];
  defaults: Record<string, VoicePrefs>;
  enabled: boolean;
}

// ---------- look & feel ----------
const PERSONA_THEME: Record<string, { color: string; soft: string; role: string }> = {
  skeptic: { color: "#7c5cff", soft: "#efeaff", role: "Friendly doubter" },
  detective: { color: "#0891b2", soft: "#e0f7fb", role: "Evidence hunter" },
  time_traveler: { color: "#d97706", soft: "#fff3dc", role: "Visitor from 1825" },
  devils_advocate: { color: "#e11d48", soft: "#ffe4ea", role: "Argues the other side" },
  philosopher: { color: "#4338ca", soft: "#e0e7ff", role: "Philosopher" },
};
const MODE_THEME: Record<string, { color: string; tag: string }> = {
  opinion_defense: { color: "#7c5cff", tag: "Defend it" },
  switch_sides: { color: "#16a34a", tag: "Flip it" },
  explain_back: { color: "#d97706", tag: "Teach it" },
  spot_trick: { color: "#db2777", tag: "Catch it" },
  headline_check: { color: "#0891b2", tag: "Check it" },
  dinner_table: { color: "#ea580c", tag: "2 players" },
  philosopher_arena: { color: "#4338ca", tag: "Debate a legend" },
};
const theme = (id: string) => PERSONA_THEME[id] ?? { color: "#7c5cff", soft: "#efeaff", role: "" };

const app = document.getElementById("app")!;
const player = new Player();
const recorder = new Recorder();

let me: Me;
let catalog: { personas: Persona[]; modes: Mode[]; voice: VoiceCatalog };
let kids: Kid[] = [];

// ---------- boot ----------
async function boot() {
  me = await get<Me>("/api/me");
  if (!me.family) return showLock();
  await loadFamily();
  route();
}

async function loadFamily() {
  [catalog, kids] = await Promise.all([get<typeof catalog>("/api/catalog"), get<Kid[]>("/api/kids")]);
}

function route() {
  document.body.dataset.area = location.hash.startsWith("#/parent") ? "parent" : "kids";
  if (location.hash.startsWith("#/parent")) return renderParent(app, { onExit: () => goHome() });
  showHome();
}

function goHome() {
  history.replaceState(null, "", "#/");
  document.body.dataset.area = "kids";
  loadFamily().then(showHome).catch(handleError);
}

window.addEventListener("hashchange", () => {
  if (me?.family) route();
});

function handleError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    showLock();
    return;
  }
  toast(err instanceof Error ? err.message : "Something went wrong.");
}

// ---------- shared bits ----------
function avatar(kid: Pick<Kid, "name" | "color">, size: "s" | "m" | "l" = "m") {
  return h("span", { class: `avatar ${size}`, style: `--kid:${kid.color}`, "aria-hidden": "true" }, kid.name.slice(0, 1).toUpperCase());
}

function muteButton() {
  const b = h("button", { class: "icon-btn", "aria-label": "Sound on or off" }, isMuted() ? "🔇" : "🔊") as HTMLButtonElement;
  b.addEventListener("click", () => {
    setMuted(!isMuted());
    b.textContent = isMuted() ? "🔇" : "🔊";
    sfx.tap();
  });
  return b;
}

function topBar(onBack: (() => void) | null, title = "") {
  return h(
    "header",
    { class: "topbar" },
    onBack
      ? h("button", { class: "icon-btn", "aria-label": "Back", onclick: () => (sfx.tap(), onBack()) }, "←")
      : h("span", { class: "brand" }, "🧠"),
    h("span", { class: "topbar-title" }, title),
    muteButton(),
  );
}

function xpBar(p: Progress, color = "var(--brand)") {
  const pct = Math.round((p.xpIntoLevel / p.xpForLevel) * 100);
  return h(
    "div",
    { class: "xp", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(p.xpForLevel), "aria-valuenow": String(p.xpIntoLevel), "aria-label": "Points toward next level" },
    h("div", { class: "xp-fill", style: `width:${pct}%;background:${color}` }),
  );
}

function screen(cls: string, ...children: (Node | null | false)[]) {
  return h("main", { class: `screen ${cls}` }, ...children);
}

// ---------- lock ----------
function showLock() {
  const input = h("input", { type: "password", placeholder: "Family password", autocomplete: "current-password", class: "big-input", "aria-label": "Family password" }) as HTMLInputElement;
  const form = h(
    "form",
    { class: "lock-card pop-in" },
    h("div", { class: "lock-faces", "aria-hidden": "true" }, ...["skeptic", "detective", "time_traveler", "devils_advocate"].map((id, i) => {
      const el = svgEl(personaArt(id), "lock-face");
      el.style.setProperty("--i", String(i));
      return el;
    })),
    h("h1", {}, "Think It Through"),
    h("p", { class: "muted" }, "Sharpen your brain against four tricky coaches."),
    input,
    h("button", { class: "btn primary big", type: "submit" }, "Let's go!"),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await send("POST", "/api/login", { password: input.value });
      me = await get<Me>("/api/me");
      await loadFamily();
      route();
    } catch (err) {
      form.classList.remove("shake");
      void form.offsetWidth;
      form.classList.add("shake");
      toast(err instanceof Error ? err.message : "Couldn't unlock.");
    }
  });
  render(app, screen("center lock", form));
}

// ---------- home: who's playing ----------
function showHome() {
  player.stop();
  const tiles = kids.map((k) =>
    h(
      "button",
      {
        class: `player-tile ${k.minutesLeft > 0 ? "" : "resting"}`,
        style: `--kid:${k.color}`,
        onclick: () => {
          sfx.tap();
          k.minutesLeft > 0 ? showHub(k) : toast(`${k.name} has used today's time. Come back tomorrow!`);
        },
      },
      avatar(k, "l"),
      h("span", { class: "player-name" }, k.name),
      h("span", { class: "player-level" }, `Lv ${k.progress.level} · ${k.progress.levelName}`),
      xpBar(k.progress, k.color),
      h(
        "span",
        { class: "player-meta" },
        k.progress.streak > 0 ? h("span", { class: "flame" }, `🔥 ${k.progress.streak}`) : null,
        h("span", {}, k.minutesLeft > 0 ? `⏱ ${k.minutesLeft} min` : "😴 Resting"),
      ),
    ),
  );
  const dinnerMode = catalog.modes.find((m) => m.id === "dinner_table");
  render(
    app,
    screen(
      "home",
      topBar(null, "Think It Through"),
      h("h1", { class: "hero-title" }, "Who's playing?"),
      me.features.practiceRobot ? h("p", { class: "notice" }, "Practice-robot mode: the AI key isn't set up yet, so replies are simple placeholders.") : null,
      kids.length ? h("div", { class: "player-grid" }, ...tiles) : h("p", { class: "panel" }, "No players yet. A parent can add them in the parent area."),
      kids.length >= 2 && dinnerMode
        ? h(
            "button",
            { class: "versus-tile", onclick: () => (sfx.tap(), showDinnerPick()) },
            h("span", { class: "versus-emoji" }, "🍽️"),
            h("span", { class: "versus-text" }, h("strong", {}, "Dinner-table debate"), h("span", {}, "Two players face off. Best reasoning wins!")),
            h("span", { class: "chev" }, "›"),
          )
        : null,
      h("footer", { class: "foot" }, h("a", { href: "#/parent", class: "link" }, "👤 Parent area")),
    ),
  );
}

// ---------- kid hub ----------
function showHub(kid: Kid) {
  const p = kid.progress;
  const modes = catalog.modes.filter((m) => m.kidCount === 1);
  const earned = p.badges.filter((b) => b.earned).length;
  render(
    app,
    screen(
      "hub",
      topBar(showHome),
      h(
        "section",
        { class: "hub-head", style: `--kid:${kid.color}` },
        avatar(kid, "l"),
        h(
          "div",
          { class: "hub-info" },
          h("h1", {}, `Hi ${kid.name}!`),
          h("div", { class: "level-pill" }, `Level ${p.level} · ${p.levelName}`),
          xpBar(p, kid.color),
          h("div", { class: "muted small" }, `${p.xpForLevel - p.xpIntoLevel} XP to level ${p.level + 1}`),
        ),
        h(
          "div",
          { class: "hub-stats" },
          h("div", { class: "stat" }, h("strong", {}, `🔥 ${p.streak}`), h("span", {}, "day streak")),
          h("div", { class: "stat" }, h("strong", {}, `⏱ ${kid.minutesLeft}`), h("span", {}, "min left")),
        ),
      ),
      h("h2", { class: "section-title" }, "Pick a game"),
      h(
        "div",
        { class: "game-grid" },
        ...modes.map((m, i) => {
          const t = MODE_THEME[m.id] ?? { color: "#7c5cff", tag: "" };
          return h(
            "button",
            { class: "game-card", style: `--c:${t.color};--i:${i}`, onclick: () => (sfx.tap(), m.id === "philosopher_arena" ? showPhilosophers(kid, m) : showPersonas([kid], m)) },
            svgEl(gameArt(m.id), "game-emoji"),
            h("span", { class: "game-tag" }, t.tag),
            h("strong", { class: "game-name" }, m.name),
            h("span", { class: "game-desc" }, m.description),
          );
        }),
      ),
      kids.length > 1 ? h("p", { class: "muted small center-text" }, "🍽️ Dinner-table debate needs 2 players: start it from the home screen.") : null,
      h("h2", { class: "section-title" }, `Badges `, h("span", { class: "muted" }, `${earned}/${p.badges.length}`)),
      h(
        "div",
        { class: "badge-shelf" },
        ...p.badges.map((b) =>
          h(
            "button",
            { class: `badge-chip ${b.earned ? "earned" : ""}`, "aria-label": `${b.name}: ${b.description}${b.earned ? " (earned)" : ""}`, onclick: () => toast(`${b.emoji} ${b.name}: ${b.description}${b.earned ? " ✓" : ""}`) },
            h("span", { class: "badge-emoji" }, b.earned ? b.emoji : "🔒"),
            h("span", { class: "badge-name" }, b.name),
          ),
        ),
      ),
    ),
  );
}

function showDinnerPick() {
  const chosen = new Set<number>();
  const go = h("button", { class: "btn primary big sticky-cta", disabled: true }, "Pick two players") as HTMLButtonElement;
  const tiles = kids.map((k) => {
    const b = h("button", { class: "player-tile", style: `--kid:${k.color}` }, avatar(k, "l"), h("span", { class: "player-name" }, k.name), h("span", { class: "check" }, "✓"));
    b.addEventListener("click", () => {
      if (k.minutesLeft <= 0) return toast(`${k.name} has used today's time.`);
      sfx.tap();
      if (chosen.has(k.id)) chosen.delete(k.id);
      else if (chosen.size < 2) chosen.add(k.id);
      b.classList.toggle("selected", chosen.has(k.id));
      go.disabled = chosen.size !== 2;
      go.textContent = chosen.size === 2 ? "Next →" : "Pick two players";
    });
    return b;
  });
  go.addEventListener("click", () => {
    const pair = kids.filter((k) => chosen.has(k.id));
    showPersonas(pair, catalog.modes.find((m) => m.id === "dinner_table")!);
  });
  render(app, screen("", topBar(showHome, "Dinner-table debate"), h("h1", { class: "hero-title" }, "Who's debating?"), h("div", { class: "player-grid" }, ...tiles), go));
}

// ---------- persona / topic ----------
const voiceKey = (kidId: number, persona: string) => `ct-voice-${kidId}-${persona}`;

function loadVoice(kidId: number, persona: string): VoicePrefs {
  const fallback = catalog.voice.defaults[persona] ?? { accent: "american", gender: "female", age: "adult" };
  try {
    const saved = JSON.parse(localStorage.getItem(voiceKey(kidId, persona)) ?? "null") as VoicePrefs | null;
    if (saved && catalog.voice.accents.some((x) => x.id === saved.accent)) return saved;
  } catch {
    /* ignore */
  }
  return catalog.voice.accents.some((x) => x.id === fallback.accent) ? { ...fallback } : { ...fallback, accent: catalog.voice.accents[0]?.id ?? "american" };
}

function showPersonas(selected: Kid[], mode: Mode) {
  const allowed = new Set(catalog.personas.map((p) => p.id).filter((id) => selected.every((k) => k.personas.includes(id))));
  const back = () => (mode.kidCount === 2 ? showDinnerPick() : showHub(selected[0]));
  const ordered = [...catalog.personas].sort((a, b) => Number(b.id === mode.defaultPersona) - Number(a.id === mode.defaultPersona));
  const owner = selected[0].id;
  let chosen = ordered.find((p) => allowed.has(p.id)) ?? ordered[0];
  let voice = loadVoice(owner, chosen.id);

  const cards = new Map<string, HTMLElement>();
  const faces = new Map<string, HTMLElement>();
  const grid = h("div", { class: "persona-grid", role: "radiogroup", "aria-label": "Coach" });
  ordered.forEach((p, i) => {
    const t = theme(p.id);
    const ok = allowed.has(p.id);
    const face = svgEl(personaArt(p.id), "persona-face");
    faces.set(p.id, face);
    const card = h(
      "button",
      { class: `persona-card ${ok ? "" : "locked"}`, role: "radio", style: `--c:${t.color};--soft:${t.soft};--i:${i}` },
      p.id === mode.defaultPersona ? h("span", { class: "sticker" }, "⭐ Best pick") : null,
      face,
      h("span", { class: "persona-text" }, h("strong", {}, p.name), h("span", { class: "persona-role" }, t.role), h("span", { class: "persona-tag" }, p.tagline)),
      ok ? h("span", { class: "pick-dot" }) : h("span", { class: "lock" }, "🔒"),
    );
    card.addEventListener("click", () => {
      if (!ok) {
        buzz(30);
        return toast("🔒 Locked. Ask a parent to unlock this coach!");
      }
      sfx.tap();
      chosen = p;
      voice = loadVoice(owner, p.id);
      sync();
    });
    cards.set(p.id, card);
    grid.append(card);
  });

  // ----- voice options -----
  const seg = (label: string, options: { value: string; text: string }[], get: () => string, set: (v: string) => void) => {
    const row = h("div", { class: "seg", role: "radiogroup", "aria-label": label });
    const draw = () =>
      row.replaceChildren(
        ...options.map((o) =>
          h(
            "button",
            { class: `seg-btn ${get() === o.value ? "on" : ""}`, role: "radio", "aria-checked": String(get() === o.value), onclick: () => (set(o.value), sfx.tap(), sync()) },
            o.text,
          ),
        ),
      );
    return { el: h("div", { class: "voice-row" }, h("span", { class: "voice-label" }, label), row), draw };
  };
  const accentSeg = seg("Accent", catalog.voice.accents.map((a) => ({ value: a.id, text: `${a.flag} ${a.label}` })), () => voice.accent, (v) => (voice.accent = v));
  const genderSeg = seg("Voice", [{ value: "female", text: "👩 Female" }, { value: "male", text: "👨 Male" }], () => voice.gender, (v) => (voice.gender = v as VoicePrefs["gender"]));
  const ageSeg = seg("Age", [{ value: "adult", text: "🧑 Adult" }, { value: "teen", text: "🎧 Teenager" }], () => voice.age, (v) => (voice.age = v as VoicePrefs["age"]));
  const ageHint = h("p", { class: "voice-hint" });
  const previewBtn = h("button", { class: "btn preview-btn", type: "button" }, "▶ Hear it") as HTMLButtonElement;
  const previewNote = h("span", { class: "voice-hint", "aria-live": "polite" });
  previewBtn.addEventListener("click", async () => {
    player.unlock();
    player.stop();
    previewBtn.disabled = true;
    previewBtn.textContent = "… loading";
    try {
      const res = await send<{ audio: string | null; voiceName?: string; exact?: boolean }>("POST", "/api/voice-preview", { persona: chosen.id, voice });
      if (res.audio) player.enqueue(0, res.audio);
      previewNote.textContent = res.voiceName ? `${res.exact === false ? "Closest match" : "Voice"}: ${res.voiceName}` : "";
    } catch (err) {
      handleError(err);
    } finally {
      previewBtn.disabled = false;
      previewBtn.textContent = "▶ Hear it";
    }
  });
  const voicePanel = h(
    "section",
    { class: "voice-panel" },
    h("h2", { class: "voice-title" }, "🎙️ Voice"),
    catalog.voice.enabled ? accentSeg.el : null,
    catalog.voice.enabled ? genderSeg.el : null,
    ageSeg.el,
    ageHint,
    catalog.voice.enabled ? h("div", { class: "preview-row" }, previewBtn, previewNote) : null,
  );

  const go = h("button", { class: "btn primary big sticky-cta" }) as HTMLButtonElement;
  go.addEventListener("click", () => {
    localStorage.setItem(voiceKey(owner, chosen.id), JSON.stringify(voice));
    player.stop();
    sfx.tap();
    showTopics(selected, mode, chosen, voice);
  });

  function sync() {
    previewNote.textContent = "";
    for (const [id, card] of cards) {
      const on = id === chosen.id;
      card.classList.toggle("chosen", on);
      card.setAttribute("aria-checked", String(on));
      faces.get(id)!.innerHTML = personaArt(id, voice.age === "teen" && on);
    }
    accentSeg.draw();
    genderSeg.draw();
    ageSeg.draw();
    ageHint.textContent =
      voice.age === "teen"
        ? "Teen mode: same tough questions, but more casual, with some teen slang now and then."
        : "Adult mode: a friendly grown-up coach.";
    voicePanel.style.setProperty("--c", theme(chosen.id).color);
    go.style.setProperty("--btn", theme(chosen.id).color);
    go.textContent = `Play with ${voice.age === "teen" ? "Teen " : ""}${chosen.name.replace(/^The /, "")} →`;
  }
  sync();

  render(
    app,
    screen(
      "",
      topBar(back, `${mode.emoji} ${mode.name}`),
      h("h1", { class: "hero-title" }, mode.kidCount === 2 ? "Pick your referee" : "Pick your opponent"),
      grid,
      voicePanel,
      go,
    ),
  );
}

async function showTopics(selected: Kid[], mode: Mode, persona: Persona, voice: VoicePrefs) {
  const back = () => showPersonas(selected, mode);
  const kidIds = selected.map((k) => k.id);
  const t = theme(persona.id);
  if (mode.topicKind === "none") return startSession(selected, mode, persona, voice, {});
  if (mode.topicKind === "subject") {
    const input = h("input", { class: "big-input", maxlength: "120", placeholder: "e.g. volcanoes, fractions, the water cycle", "aria-label": "What you learned" }) as HTMLInputElement;
    const ideas = ["Volcanoes", "Photosynthesis", "Fractions", "The water cycle", "Gravity", "Ancient Egypt"];
    const form = h(
      "form",
      { class: "panel" },
      h("label", { class: "label" }, `${persona.emoji} "Teach me something you learned!"`),
      input,
      h("div", { class: "chips" }, ...ideas.map((i) => h("button", { type: "button", class: "chip", onclick: () => ((input.value = i), sfx.tap()) }, i))),
      h("button", { class: "btn primary big", type: "submit", style: `--btn:${t.color}` }, "Start teaching"),
    );
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (input.value.trim().length < 2) return toast("Type what you learned first.");
      startSession(selected, mode, persona, voice, { subject: input.value.trim() });
    });
    render(app, screen("", topBar(back, `${mode.emoji} ${mode.name}`), h("h1", { class: "hero-title" }, "Be the teacher"), form));
    return;
  }
  const type = mode.topicKind === "headline" ? "headline" : "topic";
  let cards: Card[];
  try {
    cards = await get<Card[]>(`/api/content?type=${type}&kidIds=${kidIds.join(",")}`);
  } catch (err) {
    return handleError(err);
  }
  const categories = [...new Set(cards.map((c) => c.category))];
  let active = "All";
  const list = h("div", { class: "topic-list" });
  const tabs = h("div", { class: "chips scroll" });
  const draw = () => {
    tabs.replaceChildren(
      ...["All", ...categories].map((c) => h("button", { class: `chip ${c === active ? "active" : ""}`, onclick: () => ((active = c), sfx.tap(), draw()) }, c)),
    );
    const shown = cards.filter((c) => active === "All" || c.category === active);
    list.replaceChildren(
      ...shown.map((c) =>
        h(
          "button",
          { class: "topic-card", onclick: () => startSession(selected, mode, persona, voice, { contentId: c.id }) },
          h("span", { class: "topic-cat" }, c.category),
          type === "headline" ? h("strong", { class: "headline" }, `“${c.text}”`) : h("strong", {}, c.title ?? ""),
          type === "headline"
            ? h("span", { class: "muted small" }, c.source ?? "")
            : h("span", { class: "topic-sides" }, h("span", {}, c.sides?.[0] ?? ""), h("em", {}, "vs"), h("span", {}, c.sides?.[1] ?? "")),
        ),
      ),
    );
  };
  const surprise = h(
    "button",
    {
      class: "dice-btn",
      style: `--c:${t.color}`,
      onclick: (e: Event) => {
        const c = cards[Math.floor(Math.random() * cards.length)];
        (e.currentTarget as HTMLElement).classList.add("roll");
        sfx.tap();
        if (c) setTimeout(() => startSession(selected, mode, persona, voice, { contentId: c.id }), 450);
      },
    },
    h("span", { class: "dice" }, "🎲"),
    " Surprise me!",
  );
  const suggest = type === "topic" ? h("button", { class: "btn ghost", onclick: () => showSuggest(selected[0], () => showTopics(selected, mode, persona, voice)) }, "💡 Suggest a question") : null;
  draw();
  render(
    app,
    screen("", topBar(back, `${persona.emoji} vs ${selected.map((k) => k.name).join(" & ")}`), h("h1", { class: "hero-title" }, type === "headline" ? "Pick a headline to investigate" : "Pick a question"), surprise, tabs, list, suggest),
  );
}

function showSuggest(kid: Kid, back: () => void) {
  const title = h("input", { class: "big-input", maxlength: "200", placeholder: "e.g. Should pizza count as a vegetable?", "aria-label": "Question" }) as HTMLInputElement;
  const a = h("input", { class: "big-input", maxlength: "120", placeholder: "One side, e.g. Yes, it should", "aria-label": "One side" }) as HTMLInputElement;
  const b = h("input", { class: "big-input", maxlength: "120", placeholder: "Other side, e.g. No way", "aria-label": "Other side" }) as HTMLInputElement;
  const form = h("form", { class: "panel" }, h("label", { class: "label" }, "Your debate question"), title, a, b, h("button", { class: "btn primary big", type: "submit" }, "Send to a parent"));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await send<{ message: string }>("POST", "/api/suggestions", { kidId: kid.id, title: title.value, sides: [a.value, b.value] });
      toast(res.message);
      back();
    } catch (err) {
      handleError(err);
    }
  });
  render(app, screen("", topBar(back), h("h1", { class: "hero-title" }, "Suggest a question"), form));
}

// ---------- philosopher's arena ----------
let philosophers: PhilosopherCard[] | null = null;
const LEVELS: { level: 1 | 2 | 3; name: string; icon: string; hint: string }[] = [
  { level: 1, name: "Starter", icon: "🌱", hint: "Big questions in everyday words" },
  { level: 2, name: "Thinker", icon: "🌿", hint: "Trickier ideas, more back-and-forth" },
  { level: 3, name: "Deep dive", icon: "🌳", hint: "Advanced questions for bold thinkers" },
];
const ERAS = ["Ancient", "Medieval", "Renaissance", "Enlightenment", "1800s", "1900s", "Today"];

async function loadPhilosophers(): Promise<PhilosopherCard[]> {
  philosophers ??= await get<PhilosopherCard[]>("/api/philosophers");
  return philosophers;
}

function coachSvg(session: Session, persona: Persona): string {
  if (session.topic.kind === "philosopher") {
    const p = philosophers?.find((x) => x.id === session.topic.philosopherId);
    if (p) return portraitSvg(p.look);
  }
  return personaArt(persona.id, session.voice?.age === "teen");
}

function philosopherPersona(p: PhilosopherCard): Persona {
  return { id: "philosopher", name: p.name, emoji: "🏛️", tagline: p.idea };
}

function portrait(p: PhilosopherCard, cls = "ph-portrait") {
  return svgEl(portraitSvg(p.look), cls);
}

// --- arena data
interface ArenaTopic {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  color: string;
}
interface ArenaCluster {
  id: string;
  topic: string;
  question: string;
}
interface ArenaLink {
  from: string;
  to: string;
  kind: "taught" | "inspired" | "argued";
  note: string;
}
type ArenaQuestion = PhilosopherCard["questions"][number];
type ArenaState = { tab: "topics" | "timeline"; level: 0 | 1 | 2 | 3; era: string; search: string; scroll?: number };

let arenaMap: { topics: ArenaTopic[]; clusters: ArenaCluster[]; links: ArenaLink[] } | null = null;
let debated = new Set<string>();
const ARENA_COLOR = () => MODE_THEME.philosopher_arena.color;

async function loadArena(kid: Kid) {
  const [list, map, done] = await Promise.all([
    loadPhilosophers(),
    arenaMap ? Promise.resolve(arenaMap) : get<NonNullable<typeof arenaMap>>("/api/philosophy-map"),
    get<{ questionIds: string[] }>(`/api/kids/${kid.id}/debated`).catch(() => ({ questionIds: [] })),
  ]);
  arenaMap = map;
  debated = new Set(done.questionIds);
  return { list, map };
}

const levelInfo = (l: number) => LEVELS[l - 1];
const shortName = (p: PhilosopherCard) => (p.name.includes("(") ? p.name.split(" (")[0] : p.name.split(" ").length > 2 ? p.name : p.name.split(" ").pop()!);
const findQuestion = (list: PhilosopherCard[], qid: string) => {
  for (const p of list) {
    const q = p.questions.find((x) => x.id === qid);
    if (q) return { p, q };
  }
  return null;
};

function levelFilter(state: ArenaState, redraw: () => void) {
  return h(
    "div",
    { class: "chips level-filter", role: "group", "aria-label": "Level" },
    h("button", { class: `chip ${state.level === 0 ? "active" : ""}`, onclick: () => ((state.level = 0), sfx.tap(), redraw()) }, "All levels"),
    ...LEVELS.map((l) => h("button", { class: `chip ${state.level === l.level ? "active" : ""}`, onclick: () => ((state.level = l.level), sfx.tap(), redraw()) }, `${l.icon} ${l.name}`)),
  );
}

/** One debate: "Kant says NEVER" + the question + a clear ⚔️ button. */
function debateCard(kid: Kid, mode: Mode, p: PhilosopherCard, q: ArenaQuestion, back: () => void, opts: { showQuestion?: boolean } = {}) {
  const done = debated.has(q.id);
  const start = () => (sfx.tap(), startPhilosopher(kid, mode, p, { questionId: q.id }));
  return h(
    "div",
    { class: `debate-card ${done ? "done" : ""}`, style: `--c:${ARENA_COLOR()}` },
    h("button", { class: "debate-who", "aria-label": `About ${p.name}`, onclick: () => (sfx.tap(), showPhilosopher(kid, mode, p, back)) }, portrait(p, "ph-portrait sm")),
    h(
      "button",
      { class: "debate-main", onclick: start },
      h("span", { class: "debate-says" }, h("strong", {}, shortName(p)), " says ", h("span", { class: "stance" }, (q.stance ?? "…").toUpperCase())),
      opts.showQuestion === false ? null : h("span", { class: "debate-q" }, q.question),
      h("span", { class: "debate-meta" }, `${levelInfo(q.level).icon} ${levelInfo(q.level).name}`, done ? h("span", { class: "done-tag" }, " · ✓ Debated") : null),
    ),
    h("button", { class: "debate-go", "aria-label": `Debate ${p.name}: ${q.question}`, onclick: start }, "⚔️", h("small", {}, "Debate")),
  );
}

// ---------- arena home: topics or timeline ----------
async function showPhilosophers(kid: Kid, mode: Mode, state: ArenaState = { tab: "topics", level: 0, era: "All", search: "" }) {
  let data: Awaited<ReturnType<typeof loadArena>>;
  try {
    data = await loadArena(kid);
  } catch (err) {
    return handleError(err);
  }
  const { list, map } = data;
  const back = () => showPhilosophers(kid, mode, { ...state, scroll: window.scrollY });
  const body = h("div", { class: "arena-body" });
  const tabs = h("div", { class: "seg arena-tabs", role: "tablist", style: `--c:${ARENA_COLOR()}` });

  const drawTopics = () => {
    const all = list.flatMap((p) => p.questions);
    body.replaceChildren(
      h("p", { class: "muted center-text" }, "Pick a big question topic. Then pick a philosopher to argue against!"),
      levelFilter(state, drawTopics),
      h(
        "div",
        { class: "topic-grid" },
        ...map.topics.map((t, i) => {
          const qs = all.filter((q) => q.topic === t.id && (state.level === 0 || q.level === state.level));
          const done = qs.filter((q) => debated.has(q.id)).length;
          return h(
            "button",
            { class: "topic-tile", style: `--c:${t.color};--i:${i}`, onclick: () => (sfx.tap(), showArenaTopic(kid, mode, t, state)) },
            h("span", { class: "topic-emoji", "aria-hidden": "true" }, t.emoji),
            h("strong", {}, t.name),
            h("span", { class: "topic-blurb" }, t.blurb),
            h("span", { class: "topic-count" }, `${qs.length} debates${done ? ` · ✓ ${done}` : ""}`),
            h("span", { class: "topic-bar" }, h("i", { style: `width:${qs.length ? Math.round((done / qs.length) * 100) : 0}%` })),
          );
        }),
      ),
    );
  };

  const drawTimeline = () => {
    const search = h("input", { class: "big-input ph-search", type: "search", placeholder: "🔎 Search by name or idea", value: state.search, "aria-label": "Search philosophers" }) as HTMLInputElement;
    const eraChips = h("div", { class: "chips scroll" });
    const line = h("ol", { class: "timeline" });
    const count = h("p", { class: "muted small" });
    const byId = new Map(list.map((p) => [p.id, p]));
    const KIND = { taught: "Student of", inspired: "Inspired by", argued: "Argued with" } as const;
    const drawLine = () => {
      eraChips.replaceChildren(
        ...["All", ...ERAS.filter((e) => list.some((p) => p.era === e))].map((e) =>
          h("button", { class: `chip ${state.era === e ? "active" : ""}`, onclick: () => ((state.era = e), sfx.tap(), drawLine()) }, e),
        ),
      );
      const q = state.search.trim().toLowerCase();
      const shown = list.filter((p) => (q ? `${p.name} ${p.idea} ${p.place}`.toLowerCase().includes(q) : state.era === "All" || p.era === state.era));
      count.textContent = `${shown.length} philosopher${shown.length === 1 ? "" : "s"}, oldest first`;
      let lastEra = "";
      const items: Node[] = [];
      for (const p of shown) {
        if (p.era !== lastEra) {
          lastEra = p.era;
          items.push(h("li", { class: "tl-era" }, h("span", {}, p.era)));
        }
        const links = map.links.filter((l) => l.to === p.id && byId.has(l.from));
        const done = p.questions.filter((x) => debated.has(x.id)).length;
        items.push(
          h(
            "li",
            { class: "tl-item", id: `tl-${p.id}` },
            h("span", { class: "tl-dot", "aria-hidden": "true" }),
            h(
              "button",
              { class: "tl-card", onclick: () => ((state.scroll = window.scrollY), sfx.tap(), showPhilosopher(kid, mode, p, back)) },
              portrait(p, "ph-portrait sm"),
              h(
                "span",
                { class: "tl-text" },
                h("strong", {}, p.name),
                h("span", { class: "ph-meta" }, `📅 ${p.years} · 📍 ${p.place}`),
                h("span", { class: "tl-idea" }, p.idea),
                done ? h("span", { class: "done-tag" }, `✓ ${done} debated`) : null,
              ),
            ),
            links.length
              ? h(
                  "div",
                  { class: "tl-links" },
                  ...links.map((l) =>
                    h(
                      "button",
                      {
                        class: `tl-link ${l.kind}`,
                        title: l.note,
                        onclick: () => {
                          sfx.tap();
                          const target = document.getElementById(`tl-${l.from}`);
                          if (!target) {
                            state.era = "All";
                            state.search = "";
                            search.value = "";
                            drawLine();
                          }
                          const el = document.getElementById(`tl-${l.from}`);
                          el?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
                          el?.classList.remove("flash");
                          void el?.offsetWidth;
                          el?.classList.add("flash");
                        },
                      },
                      `${l.kind === "taught" ? "🎓" : l.kind === "inspired" ? "💡" : "⚔️"} ${KIND[l.kind]} ${shortName(byId.get(l.from)!)}`,
                    ),
                  ),
                )
              : null,
          ),
        );
      }
      line.replaceChildren(...items);
    };
    search.addEventListener("input", () => {
      state.search = search.value;
      drawLine();
    });
    drawLine();
    body.replaceChildren(
      h("p", { class: "muted center-text" }, "Travel through 2,600 years of big thinkers. Tap someone to meet them."),
      search,
      eraChips,
      h(
        "button",
        {
          class: "dice-btn",
          style: `--c:${ARENA_COLOR()}`,
          onclick: (e: Event) => {
            const p = list[Math.floor(Math.random() * list.length)];
            (e.currentTarget as HTMLElement).classList.add("roll");
            sfx.tap();
            setTimeout(() => showPhilosopher(kid, mode, p, back), 450);
          },
        },
        h("span", { class: "dice" }, "🎲"),
        " Surprise me!",
      ),
      count,
      line,
    );
  };

  const draw = () => {
    tabs.replaceChildren(
      ...(
        [
          ["topics", "🎯 Big questions"],
          ["timeline", "🕰️ Timeline"],
        ] as const
      ).map(([id, label]) =>
        h("button", { class: `seg-btn ${state.tab === id ? "on" : ""}`, role: "tab", "aria-selected": String(state.tab === id), onclick: () => ((state.tab = id), (state.scroll = 0), sfx.tap(), draw()) }, label),
      ),
    );
    if (state.tab === "topics") drawTopics();
    else drawTimeline();
  };
  draw();
  render(app, screen("", topBar(() => showHub(kid), `${mode.emoji} ${mode.name}`), h("h1", { class: "hero-title" }, "Philosopher's Arena"), tabs, body));
  if (state.scroll) window.scrollTo(0, state.scroll);
}

// ---------- one topic: grouped debates ----------
/** Shows the first `n` items and a "Show N more" button for the rest. */
function moreList(items: Node[], n: number, label: (rest: number) => string): Node[] {
  if (items.length <= n + 1) return items;
  const rest = items.slice(n);
  const btn = h("button", { class: "btn ghost show-more" }, label(rest.length));
  btn.addEventListener("click", () => {
    sfx.tap();
    btn.replaceWith(...rest);
  });
  return [...items.slice(0, n), btn];
}

function showArenaTopic(kid: Kid, mode: Mode, t: ArenaTopic, arenaState: ArenaState, scroll = 0) {
  const list = philosophers ?? [];
  const map = arenaMap!;
  const body = h("div", { class: "topic-debates" });
  const backHere = () => showArenaTopic(kid, mode, t, arenaState, window.scrollY);
  const draw = () => {
    const fits = (q: ArenaQuestion) => q.topic === t.id && (arenaState.level === 0 || q.level === arenaState.level);
    const entries = list.flatMap((p) => p.questions.filter(fits).map((q) => ({ p, q })));
    const clusters = map.clusters
      .filter((c) => c.topic === t.id)
      .map((c) => ({ c, members: entries.filter((e) => e.q.cluster === c.id) }))
      .filter((x) => x.members.length >= 2);
    const shownClusters = new Set(clusters.map((x) => x.c.id));
    const singles = entries.filter((e) => !e.q.cluster || !shownClusters.has(e.q.cluster)).sort((a, b) => a.q.level - b.q.level || a.p.born - b.p.born);
    body.replaceChildren(
      ...([
      levelFilter(arenaState, draw),
      clusters.length ? h("h2", { class: "section-title" }, "⚔️ Pick your opponent") : null,
      ...clusters.map(({ c, members }) =>
        h(
          "section",
          { class: "clash", style: `--c:${t.color}` },
          h("h3", { class: "clash-q" }, c.question),
          h("p", { class: "muted small" }, `${new Set(members.map((m) => m.p.id)).size} philosophers take a side. Who do you want to argue against?`),
          ...moreList(
            members.sort((a, b) => a.p.born - b.p.born).map(({ p, q }) => debateCard(kid, mode, p, q, backHere, { showQuestion: q.question !== c.question })),
            3,
            (n) => `Show ${n} more philosopher${n === 1 ? "" : "s"}`,
          ),
        ),
      ),
      singles.length ? h("h2", { class: "section-title" }, clusters.length ? "More debates" : "Pick a debate") : null,
      ...moreList(
        singles.map(({ p, q }) => debateCard(kid, mode, p, q, backHere)),
        6,
        (n) => `Show ${n} more debates`,
      ),
      entries.length ? null : h("p", { class: "muted center-text" }, "No debates at this level here yet. Try another level!"),
      ].filter(Boolean) as Node[]),
    );
  };
  draw();
  render(
    app,
    screen(
      "",
      topBar(() => showPhilosophers(kid, mode, { ...arenaState, tab: "topics", scroll: 0 }), `${mode.emoji} ${mode.name}`),
      h("div", { class: "topic-hero", style: `--c:${t.color}` }, h("span", { class: "topic-emoji big" }, t.emoji), h("h1", {}, t.name), h("p", {}, t.blurb)),
      body,
    ),
  );
  if (scroll) window.scrollTo(0, scroll);
}

// ---------- one philosopher ----------
function showPhilosopher(kid: Kid, mode: Mode, p: PhilosopherCard, back: () => void) {
  const available = LEVELS.filter((l) => p.questions.some((q) => q.level === l.level));
  let level: 1 | 2 | 3 = available[0]?.level ?? 1;
  const tabs = h("div", { class: "seg level-tabs", role: "tablist", style: `--c:${ARENA_COLOR()}` });
  const list = h("div", { class: "debate-list" });
  const hint = h("p", { class: "voice-hint" });
  const self = () => showPhilosopher(kid, mode, p, back);
  const draw = () => {
    tabs.replaceChildren(
      ...available.map((l) =>
        h("button", { class: `seg-btn ${l.level === level ? "on" : ""}`, role: "tab", "aria-selected": String(l.level === level), onclick: () => ((level = l.level), sfx.tap(), draw()) }, `${l.icon} ${l.name}`),
      ),
    );
    hint.textContent = levelInfo(level).hint;
    list.replaceChildren(...p.questions.filter((q) => q.level === level).map((q) => debateCard(kid, mode, p, q, self)));
  };

  // Own question: a small link that opens the form.
  const own = h("input", { class: "big-input", maxlength: "200", placeholder: "e.g. Should kids have phones at dinner?", "aria-label": "Your own question" }) as HTMLInputElement;
  const ownForm = h(
    "form",
    { class: "panel own-q hidden" },
    h("p", { class: "voice-hint" }, `${shortName(p)} will answer the way their ideas point, and defend it.`),
    own,
    h("button", { class: "btn primary", type: "submit", style: `--btn:${ARENA_COLOR()}` }, "⚔️ Debate my question"),
  );
  ownForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (own.value.trim().length < 5) return toast("Type your question first.");
    startPhilosopher(kid, mode, p, { question: own.value.trim(), level });
  });
  const ownLink = h(
    "button",
    {
      class: "link-btn own-link",
      onclick: () => {
        sfx.tap();
        ownForm.classList.toggle("hidden");
        if (!ownForm.classList.contains("hidden")) own.focus();
      },
    },
    `💭 Got your own question? Ask ${shortName(p)} →`,
  );

  // Connections to other philosophers.
  const byId = new Map((philosophers ?? []).map((x) => [x.id, x]));
  const links = (arenaMap?.links ?? []).filter((l) => (l.to === p.id && byId.has(l.from)) || (l.from === p.id && byId.has(l.to)));
  const linkLabel = (l: ArenaLink) => {
    const incoming = l.to === p.id;
    const other = byId.get(incoming ? l.from : l.to)!;
    const text =
      l.kind === "taught" ? (incoming ? `🎓 Student of ${other.name}` : `🎓 Teacher of ${other.name}`) : l.kind === "inspired" ? (incoming ? `💡 Inspired by ${other.name}` : `💡 Inspired ${other.name}`) : incoming ? `⚔️ Argued with ${other.name}` : `⚔️ Challenged by ${other.name}`;
    return h("button", { class: `tl-link ${l.kind}`, title: l.note, onclick: () => (sfx.tap(), player.stop(), showPhilosopher(kid, mode, other, self)) }, text);
  };

  const hear = h("button", { class: "btn preview-btn", type: "button", style: `--c:${ARENA_COLOR()}` }, "▶ Hear my voice") as HTMLButtonElement;
  hear.addEventListener("click", async () => {
    player.unlock();
    player.stop();
    hear.disabled = true;
    try {
      const res = await send<{ audio: string | null }>("POST", `/api/philosophers/${p.id}/preview`);
      if (res.audio) player.enqueue(0, res.audio);
      else toast("Voices aren't set up yet.");
    } catch (err) {
      handleError(err);
    } finally {
      hear.disabled = false;
    }
  });
  draw();
  render(
    app,
    screen(
      "",
      topBar(() => (player.stop(), back()), `${mode.emoji} ${mode.name}`),
      h(
        "section",
        { class: "ph-hero" },
        portrait(p, "ph-portrait big"),
        h(
          "div",
          { class: "ph-hero-text" },
          h("h1", {}, p.name),
          h("div", { class: "ph-facts" }, h("span", {}, `📅 ${p.years}`), h("span", {}, `📍 ${p.place}`)),
          h("p", { class: "ph-idea" }, `“${p.idea}”`),
          h("p", { class: "muted small" }, `Fun fact: ${p.fact}`),
          me.features.voiceOutput ? hear : null,
        ),
      ),
      links.length ? h("div", { class: "tl-links center" }, ...links.map(linkLabel)) : null,
      h("h2", { class: "section-title" }, "⚔️ Pick a debate"),
      h("p", { class: "muted small" }, `Tap a debate to start. ${shortName(p)} will defend their side. Your job: find the hole in it!`),
      tabs,
      hint,
      list,
      ownLink,
      ownForm,
    ),
  );
}

async function startPhilosopher(kid: Kid, mode: Mode, p: PhilosopherCard, topic: { questionId?: string; question?: string; level?: 1 | 2 | 3 }) {
  player.unlock();
  player.stop();
  try {
    const session = await send<Session>("POST", "/api/sessions", { kidIds: [kid.id], persona: "philosopher", mode: mode.id, philosopherId: p.id, ...topic });
    showSession(session, [kid], mode, philosopherPersona(p));
  } catch (err) {
    handleError(err);
  }
}

async function startSession(selected: Kid[], mode: Mode, persona: Persona, voice: VoicePrefs, topic: { contentId?: number; subject?: string }) {
  player.unlock();
  try {
    const session = await send<Session>("POST", "/api/sessions", {
      kidIds: selected.map((k) => k.id),
      persona: persona.id,
      mode: mode.id,
      voice,
      ...topic,
    });
    showSession(session, selected, mode, persona);
  } catch (err) {
    handleError(err);
  }
}

// ---------- tug of war ----------
interface Side {
  name: string;
  color: string;
  face: HTMLElement;
}

class TugOfWar {
  el: HTMLElement;
  private knot: HTMLElement;
  private rope: HTMLElement;
  private caption: HTMLElement;
  private pops: HTMLElement;
  private leftEl: HTMLElement;
  private rightEl: HTMLElement;
  value = 0;

  constructor(private left: Side, private right: Side, private single: boolean) {
    this.knot = h("div", { class: "tug-knot" }, h("span", {}, "🚩"));
    this.rope = h("div", { class: "tug-rope" }, h("div", { class: "tug-mid" }), this.knot);
    this.caption = h("div", { class: "tug-caption", "aria-live": "polite" }, "Make a good thinking move to take the lead!");
    this.pops = h("div", { class: "tug-pops" });
    this.leftEl = h("div", { class: "tug-side left", style: `--c:${left.color}` }, left.face, h("span", {}, left.name));
    this.rightEl = h("div", { class: "tug-side right", style: `--c:${right.color}` }, right.face, h("span", {}, right.name));
    this.el = h(
      "section",
      { class: "tug", style: `--lc:${left.color};--rc:${right.color}`, "aria-label": "Debate score" },
      h("div", { class: "tug-row" }, this.leftEl, this.rope, this.rightEl),
      this.caption,
      this.pops,
    );
  }

  set(value: number) {
    this.value = value;
    // Positive pulls toward the left side.
    this.knot.style.left = `${50 - value / 2}%`;
    this.rope.style.setProperty("--lean", String(value / 100));
    this.leftEl.classList.toggle("winning", value > 15);
    this.rightEl.classList.toggle("winning", value < -15);
  }

  call(e: Extract<TurnEvent, { type: "referee" }>) {
    const toLeft = e.delta > 0 || (e.delta === 0 && e.rope >= 100);
    const who = toLeft ? this.left : this.right;
    this.set(e.rope);
    const side = toLeft ? this.leftEl : this.rightEl;
    side.classList.remove("tug-flex");
    void side.offsetWidth;
    side.classList.add("tug-flex");
    // Kids see the XP they earn (points x 5, as in progress.ts); a pull toward the coach just shows the label.
    const kidPull = !this.single || toLeft;
    const pop = h("div", { class: `tug-pop ${toLeft ? "left" : "right"}`, style: `--c:${who.color}` }, kidPull ? h("strong", {}, `+${e.points * 5} XP`) : null, h("span", {}, e.label));
    this.pops.append(pop);
    setTimeout(() => pop.remove(), 2600);
    this.caption.textContent = e.comment || this.mood();
    if (this.single && !toLeft) sfx.pullDown();
    else sfx.pullUp(e.points);
    buzz(toLeft ? 20 : 8);
  }

  mood(): string {
    const v = this.value;
    const l = this.left.name;
    const r = this.right.name;
    if (this.single) {
      if (v >= 60) return `${l} is crushing it! 💪`;
      if (v >= 20) return `${l} is taking the lead!`;
      if (v > -20) return "Neck and neck!";
      return `${r} is ahead. Give a reason to catch up!`;
    }
    if (v >= 20) return `${l} is taking the lead!`;
    if (v <= -20) return `${r} is taking the lead!`;
    return "Neck and neck!";
  }
}

// ---------- session ----------
type CoachState = "idle" | "listening" | "thinking" | "speaking";

function showSession(session: Session, selected: Kid[], mode: Mode, persona: Persona) {
  let busy = false;
  let ended = false;
  let nextSpeakerId: number | null = selected[0].id;
  let currentBubble: HTMLElement | null = null;
  let activeMic: HTMLButtonElement | null = null;
  const t = theme(persona.id);
  const kidById = new Map(selected.map((k) => [k.id, k]));
  const dinner = selected.length > 1;
  const before = new Map(selected.map((k) => [k.id, k.progress]));

  // --- header: close, stage path, mute
  const stagePath = h("div", { class: "stage-path", "aria-label": "Progress" });
  const stageLabel = h("div", { class: "stage-label" }, "Warming up…");

  // --- tug of war
  const leftKid = dinner ? (kidById.get(session.sides?.[0]?.kidId ?? selected[0].id) ?? selected[0]) : selected[0];
  const rightKid = dinner ? (selected.find((k) => k.id !== leftKid.id) ?? selected[1]) : null;
  const tug = new TugOfWar(
    { name: leftKid.name, color: leftKid.color, face: avatar(leftKid, "s") },
    rightKid
      ? { name: rightKid.name, color: rightKid.color, face: avatar(rightKid, "s") }
      : { name: persona.id === "philosopher" ? persona.name.split(" ").slice(-1)[0] : persona.name.replace(/^The /, ""), color: t.color, face: svgEl(coachSvg(session, persona), "avatar s persona-art") },
    !dinner,
  );
  tug.set(session.rope ?? 0);

  // --- coach stage
  const coachFace = h("div", { class: "coach-face", "data-state": "idle", style: `--c:${t.color};--soft:${t.soft}` }, svgEl(coachSvg(session, persona), "coach-emoji"), h("span", { class: "coach-ring" }), h("span", { class: "coach-ring r2" }));
  const coachStatus = h("div", { class: "coach-status", "aria-live": "polite" }, `${persona.name} is getting ready…`);
  const setCoach = (s: CoachState, text?: string) => {
    coachFace.dataset.state = s;
    if (text !== undefined) coachStatus.textContent = text;
  };
  player.onStart = () => setCoach("speaking", `${persona.name} is talking…`);
  player.onIdle = () => {
    if (!busy && !recorder.recording) setCoach("idle", ended ? "All done!" : yourTurnText());
  };

  // --- topic card
  let topicCard: HTMLElement | null = null;
  if (session.topic.kind === "headline") {
    topicCard = h("div", { class: "topic-strip headline" }, h("strong", {}, `“${session.topic.text}”`), h("span", { class: "muted small" }, session.topic.source ?? ""));
  } else if (session.topic.kind === "philosopher") {
    topicCard = h("div", { class: "topic-strip" }, h("strong", {}, session.topic.question ?? session.title));
  } else if (session.topic.kind === "opinion" || session.topic.kind === "subject") {
    topicCard = h("div", { class: "topic-strip" }, h("strong", {}, session.topic.kind === "subject" ? `Teaching: ${session.title}` : session.title));
  }
  if (session.sides && topicCard) {
    topicCard.append(
      h("div", { class: "side-tags" }, ...session.sides.map((s) => h("span", { class: "side-tag", style: `--kid:${kidById.get(s.kidId)?.color ?? "#888"}` }, `${kidById.get(s.kidId)?.name}: ${s.side}`))),
    );
  }

  // --- transcript
  const transcript = h("div", { class: "transcript", "aria-live": "polite" });

  // --- controls
  const voiceIn = me.features.voiceInput && Recorder.supported();
  const micOrder = dinner && rightKid ? [leftKid, rightKid] : selected;
  const micButtons = micOrder.map((k) => {
    const b = h(
      "button",
      { class: `mic ${dinner ? "duo" : ""}`, style: `--kid:${k.color}`, "data-kid": String(k.id), "aria-label": dinner ? `${k.name}: tap to talk` : "Tap to talk" },
      h("span", { class: "mic-icon", "aria-hidden": "true" }, "🎤"),
      h("span", { class: "mic-wave", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"), h("i")),
      h("span", { class: "mic-label" }, dinner ? k.name : "Tap to talk"),
    ) as HTMLButtonElement;
    b.addEventListener("click", () => toggleTalk(k.id, b));
    return b;
  });
  const typeInput = h("input", { class: "type-input", placeholder: "Type your answer…", maxlength: "500", "aria-label": "Type your answer" }) as HTMLInputElement;
  const typeForm = h("form", { class: `type-form ${voiceIn ? "hidden" : ""}` }, typeInput, h("button", { class: "btn primary", type: "submit", style: `--btn:${t.color}` }, "Send"));
  const keyboardBtn = h("button", { class: "icon-btn soft captioned", "aria-label": "Type instead", onclick: () => toggleKeyboard() }, h("span", { "aria-hidden": "true" }, "⌨️"), h("small", { "aria-hidden": "true" }, "Type"));
  const finishBtn = h("button", { class: "icon-btn soft captioned", "aria-label": "Finish and recap", onclick: () => finish() }, h("span", { "aria-hidden": "true" }, "🏁"), h("small", { "aria-hidden": "true" }, "Finish"));
  const dock = h(
    "div",
    { class: "dock" },
    typeForm,
    h("div", { class: "dock-row" }, voiceIn ? keyboardBtn : h("span"), voiceIn ? h("div", { class: "mic-row" }, ...micButtons) : h("span", { class: "muted small" }, "Type your answer above"), finishBtn),
  );

  render(
    app,
    h(
      "main",
      { class: "screen session", style: `--c:${t.color};--soft:${t.soft}` },
      h("header", { class: "session-top" }, h("button", { class: "icon-btn", "aria-label": "Leave", onclick: () => leave() }, "✕"), h("div", { class: "stage-box" }, stagePath, stageLabel), muteButton()),
      tug.el,
      h("div", { class: "coach-stage" }, coachFace, h("div", {}, h("strong", { class: "coach-name" }, persona.name), coachStatus)),
      topicCard,
      transcript,
      dock,
    ),
  );

  function yourTurnText() {
    if (dinner && nextSpeakerId) return `${kidById.get(nextSpeakerId)?.name}'s turn! Tap your mic.`;
    return voiceIn ? "Your turn! Tap the mic." : "Your turn! Type your answer.";
  }

  function toggleKeyboard() {
    typeForm.classList.toggle("hidden");
    if (!typeForm.classList.contains("hidden")) typeInput.focus();
  }

  function leave() {
    if (!ended && !confirm("Leave this game? You can start a new one anytime.")) return;
    player.stop();
    recorder.cancel();
    if (dinner) goHome();
    else void loadFamily().then(() => showHub(kids.find((k) => k.id === selected[0].id) ?? selected[0]));
  }

  function setBusy(v: boolean) {
    busy = v;
    for (const b of micButtons) b.disabled = v && b !== activeMic;
    typeInput.disabled = v;
    finishBtn.toggleAttribute("disabled", v);
  }

  function updateSpeaker() {
    for (const b of micButtons) b.classList.toggle("next", dinner && Number(b.dataset.kid) === nextSpeakerId);
    if (!player.busy && !ended) setCoach("idle", yourTurnText());
  }

  function addBubble(role: "kid" | "coach", text: string, kidId?: number) {
    const kid = kidId ? kidById.get(kidId) : undefined;
    const bubble = h(
      "div",
      { class: `bubble ${role}`, style: kid ? `--kid:${kid.color}` : "" },
      role === "kid" && dinner ? h("span", { class: "speaker" }, kid?.name ?? "") : null,
      h("span", { class: "text" }, text),
    );
    transcript.append(bubble);
    transcript.scrollTop = transcript.scrollHeight;
    return bubble.querySelector(".text") as HTMLElement;
  }

  const moves = new Map<string, number>();
  function onEvent(e: TurnEvent) {
    switch (e.type) {
      case "kid":
        addBubble("kid", e.text, e.speakerKidId);
        setCoach("thinking", `${persona.name} is thinking…`);
        break;
      case "delta":
        if (!currentBubble) currentBubble = addBubble("coach", "");
        currentBubble.textContent += e.text;
        transcript.scrollTop = transcript.scrollHeight;
        break;
      case "audio":
        player.enqueue(e.seq, e.data);
        break;
      case "referee":
        tug.call(e);
        if (!dinner && e.delta > 0 && e.label) moves.set(e.label, (moves.get(e.label) ?? 0) + 1);
        break;
      case "paused":
        currentBubble = addBubble("coach", e.text);
        currentBubble.parentElement?.classList.add("paused");
        break;
      case "done": {
        if (currentBubble && e.text) currentBubble.textContent = e.text;
        currentBubble = null;
        stageLabel.textContent = e.stage.label;
        stagePath.replaceChildren(
          ...Array.from({ length: e.stage.count }, (_, i) => h("i", { class: i < e.stage.index ? "done" : i === e.stage.index ? "on" : "" })),
        );
        tug.set(e.rope ?? tug.value);
        nextSpeakerId = e.nextSpeakerId;
        if (e.ended) {
          ended = true;
          dock.replaceChildren(
            h("button", { class: "btn primary big glow", onclick: () => (player.stop(), showEnd(session, selected, mode, persona, tug.value, before, moves)) }, "🏆 See your results"),
          );
        }
        break;
      }
      case "error":
        toast(e.message);
        break;
    }
  }

  async function runStream(url: string, init: RequestInit, thinking: string) {
    setBusy(true);
    setCoach("thinking", thinking);
    currentBubble = null;
    try {
      await stream(url, init, onEvent);
    } catch (err) {
      handleError(err);
    } finally {
      activeMic = null;
      setBusy(false);
      updateSpeaker();
    }
  }

  async function toggleTalk(kidId: number, button: HTMLButtonElement) {
    player.unlock();
    if (recorder.recording) {
      button.classList.remove("recording");
      sfx.recStop();
      buzz();
      const blob = await recorder.stop();
      if (!(blob instanceof Blob)) {
        activeMic = null;
        setBusy(false);
        updateSpeaker();
        if (blob === "silent") {
          void send("POST", "/api/client-log", { kind: "silent_recording", ms: recorder.lastDurationMs }).catch(() => {});
          return toast("Your mic didn't pick anything up. Tap the mic and try again, or type instead.");
        }
        return toast("Tap once to start, talk, then tap again when you're done.");
      }
      await runStream(
        `/api/sessions/${session.id}/turn?speakerKidId=${kidId}&ms=${recorder.lastDurationMs}`,
        { headers: { "Content-Type": blob.type.split(";")[0] }, body: blob },
        "Listening to you…",
      );
      return;
    }
    if (busy || ended) return;
    player.stop();
    try {
      await recorder.start();
      activeMic = button;
      button.classList.add("recording");
      sfx.recStart();
      buzz();
      setBusy(true);
      setCoach("listening", "I'm listening… tap again when you're done");
    } catch {
      toast("I can't use the microphone. Check permissions, or type instead.");
      typeForm.classList.remove("hidden");
    }
  }

  typeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = typeInput.value.trim();
    if (!text || busy || ended) return;
    player.unlock();
    player.stop();
    typeInput.value = "";
    sfx.tap();
    const speakerKidId = dinner ? (nextSpeakerId ?? selected[0].id) : selected[0].id;
    await runStream(`/api/sessions/${session.id}/turn`, { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, speakerKidId }) }, `${persona.name} is thinking…`);
  });

  async function finish() {
    if (busy || ended) return;
    if (!confirm("Finish now and get your recap?")) return;
    player.stop();
    await runStream(`/api/sessions/${session.id}/finish`, {}, "Wrapping up…");
  }

  runStream(`/api/sessions/${session.id}/start`, {}, `${persona.name} is getting ready…`);
}

// ---------- recap ----------
async function showEnd(session: Session, selected: Kid[], mode: Mode, persona: Persona, rope: number, before: Map<number, Progress>, moves = new Map<string, number>()) {
  player.stop();
  const dinner = selected.length > 1;
  type Score = { name: string; total: number; reasons: number; evidence: number; responded: number; steelman: number; praise: string };
  let scores: Score[] | null = null;
  const [after, scoreRes] = await Promise.all([
    Promise.all(selected.map((k) => get<Progress>(`/api/kids/${k.id}/progress`).catch(() => null))),
    dinner ? get<{ scores: Score[] | null }>(`/api/sessions/${session.id}/scores`).catch(() => ({ scores: null })) : Promise.resolve({ scores: null }),
  ]);
  scores = scoreRes.scores;

  // Headline result
  let title: string;
  let stars: number;
  if (dinner) {
    const leftId = session.sides?.[0]?.kidId ?? selected[0].id;
    const left = selected.find((k) => k.id === leftId) ?? selected[0];
    const right = selected.find((k) => k.id !== left.id) ?? selected[1];
    title = rope > 15 ? `${left.name} wins the debate!` : rope < -15 ? `${right.name} wins the debate!` : "It's a tie! Great debate!";
    stars = 3;
  } else {
    stars = rope >= 40 ? 3 : rope > -20 ? 2 : 1;
    title = rope >= 60 ? "Total victory!" : rope >= 20 ? `You out-argued ${persona.name}!` : rope > -20 ? `Super close match with ${persona.name}!` : "Good fight! Rematch?";
  }

  const kidRows = selected.map((k, i) => {
    const b = before.get(k.id);
    const a = after[i];
    if (!a) return null;
    const gained = Math.max(0, a.xp - (b?.xp ?? 0));
    const newBadges = a.badges.filter((x) => x.earned && !b?.badges.find((y) => y.id === x.id)?.earned);
    const levelUp = b && a.level > b.level;
    return h(
      "div",
      { class: "reward-card", style: `--kid:${k.color}` },
      h("div", { class: "reward-top" }, avatar(k, "m"), h("div", {}, h("strong", {}, k.name), h("div", { class: "muted small" }, `Level ${a.level} · ${a.levelName}`)), h("span", { class: "xp-gain" }, `+${gained} XP`)),
      xpBar(a, k.color),
      levelUp ? h("div", { class: "level-up" }, `⬆️ Level up! You're now a ${a.levelName}!`) : null,
      ...newBadges.map((x) => h("div", { class: "new-badge" }, h("span", { class: "badge-emoji big" }, x.emoji), h("div", {}, h("strong", {}, `New badge: ${x.name}`), h("div", { class: "muted small" }, x.description)))),
      a.streak > 0 ? h("div", { class: "muted small" }, `🔥 ${a.streak}-day streak`) : null,
    );
  });

  const anyNewBadge = selected.some((k, i) => after[i]?.badges.some((x) => x.earned && !before.get(k.id)?.badges.find((y) => y.id === x.id)?.earned));

  render(
    app,
    screen(
      "recap",
      h(
        "div",
        { class: "trophy-row" },
        persona.id === "philosopher" ? svgEl(coachSvg(session, persona), "recap-portrait") : null,
        h("div", { class: "trophy pop-in", "aria-hidden": "true" }, stars >= 2 || dinner ? "🏆" : "🌟"),
      ),
      h("h1", { class: "hero-title" }, title),
      h("div", { class: "stars", "aria-label": `${stars} of 3 stars` }, ...[0, 1, 2].map((i) => h("span", { class: i < stars ? "on" : "", style: `--i:${i}` }, "★"))),
      moves.size
        ? h(
            "div",
            { class: "panel best-moves" },
            h("h2", {}, "⭐ Your best moves"),
            h("div", { class: "move-chips" }, ...[...moves].sort((a, b) => b[1] - a[1]).map(([label, n]) => h("span", { class: "move-chip" }, n > 1 ? `${label} ×${n}` : label))),
          )
        : h("p", { class: "muted center-text" }, "Every reason you gave made your brain stronger."),
      ...kidRows,
      scores
        ? h(
            "div",
            { class: "panel scores" },
            h("h2", {}, `${persona.emoji} Referee's scorecard`),
            ...scores.map((s) =>
              h("div", { class: "score" }, h("strong", {}, `${s.name}: ${s.total} points`), h("span", { class: "muted small" }, `Reasons ${s.reasons} · Evidence ${s.evidence} · Responding ${s.responded} · Best-argument ${s.steelman}`), h("span", {}, s.praise)),
            ),
          )
        : null,
      h(
        "div",
        { class: "recap-actions" },
        h("button", { class: "btn primary big", onclick: () => (sfx.tap(), playAgain()) }, "Play again"),
        h("button", { class: "btn ghost", onclick: () => (sfx.tap(), dinner ? goHome() : loadFamily().then(() => showHub(kids.find((k) => k.id === selected[0].id) ?? selected[0]))) }, dinner ? "Home" : "Pick another game"),
      ),
    ),
  );
  function playAgain() {
    if (dinner) return showDinnerPick();
    void loadFamily().then(() => {
      const kid = kids.find((k) => k.id === selected[0].id) ?? selected[0];
      if (mode.id === "philosopher_arena") void showPhilosophers(kid, mode);
      else showPersonas([kid], mode);
    });
  }
  sfx.win();
  confetti();
  if (anyNewBadge) setTimeout(() => sfx.badge(), 900);
}

boot().catch(handleError);
