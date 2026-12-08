import "./styles.css";
import { ApiError, get, send, stream, type TurnEvent } from "./api";
import { Player, Recorder } from "./audio";
import { renderParent } from "./parent";
import { h, render, toast } from "./dom";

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
interface Kid {
  id: number;
  name: string;
  level: "younger" | "older";
  color: string;
  minutesLeft: number;
  personas: string[];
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
  topic: { kind: string; text?: string; source?: string; title?: string; sides?: [string, string] };
  sides: { kidId: number; side: string }[] | null;
}

const app = document.getElementById("app")!;
const player = new Player();
const recorder = new Recorder();

let me: Me;
let catalog: { personas: Persona[]; modes: Mode[] };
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
  if (location.hash.startsWith("#/parent")) return renderParent(app, { onExit: () => goHome() });
  showHome();
}

function goHome() {
  history.replaceState(null, "", "#/");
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

// ---------- lock ----------
function showLock() {
  const input = h("input", { type: "password", placeholder: "Family password", autocomplete: "current-password", class: "big-input" }) as HTMLInputElement;
  const form = h(
    "form",
    { class: "card narrow" },
    h("div", { class: "logo" }, "🤔"),
    h("h1", {}, "Think It Through"),
    h("p", { class: "muted" }, "A practice partner for sharp thinking."),
    input,
    h("button", { class: "btn primary big", type: "submit" }, "Unlock"),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await send("POST", "/api/login", { password: input.value });
      me = await get<Me>("/api/me");
      await loadFamily();
      route();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't unlock.");
    }
  });
  render(app, h("main", { class: "screen center" }, form));
  input.focus();
}

// ---------- home ----------
function showHome() {
  player.stop();
  const kidCards = kids.map((k) =>
    h(
      "button",
      { class: "kid-card", style: `--kid:${k.color}`, onclick: () => (k.minutesLeft > 0 ? showModes([k]) : toast(`${k.name} has used today's time. Come back tomorrow!`)) },
      h("span", { class: "avatar" }, k.name.slice(0, 1).toUpperCase()),
      h("span", { class: "kid-name" }, k.name),
      h("span", { class: "muted small" }, k.minutesLeft > 0 ? `${k.minutesLeft} min left today` : "Done for today"),
    ),
  );
  const dinner =
    kids.length >= 2
      ? h("button", { class: "btn wide dinner", onclick: () => showDinnerPick() }, "🍽️  Dinner-table debate (two kids)")
      : null;
  render(
    app,
    h(
      "main",
      { class: "screen" },
      h("header", { class: "top" }, h("h1", {}, "Who's thinking today?")),
      me.features.practiceRobot
        ? h("p", { class: "notice" }, "Practice-robot mode: the AI key isn't set up yet, so replies are simple placeholders.")
        : null,
      kids.length
        ? h("div", { class: "kid-grid" }, ...kidCards)
        : h("p", { class: "card" }, "No kid profiles yet. A parent can add them in the parent area below."),
      dinner,
      h("footer", { class: "foot" }, h("a", { href: "#/parent", class: "link" }, "👤 Parent area")),
    ),
  );
}

function showDinnerPick() {
  const chosen = new Set<number>();
  const go = h("button", { class: "btn primary big", disabled: true }, "Next") as HTMLButtonElement;
  const cards = kids.map((k) => {
    const b = h(
      "button",
      { class: "kid-card", style: `--kid:${k.color}` },
      h("span", { class: "avatar" }, k.name.slice(0, 1).toUpperCase()),
      h("span", { class: "kid-name" }, k.name),
    );
    b.addEventListener("click", () => {
      if (k.minutesLeft <= 0) return toast(`${k.name} has used today's time.`);
      if (chosen.has(k.id)) chosen.delete(k.id);
      else if (chosen.size < 2) chosen.add(k.id);
      b.classList.toggle("selected", chosen.has(k.id));
      go.disabled = chosen.size !== 2;
    });
    return b;
  });
  go.addEventListener("click", () => {
    const pair = kids.filter((k) => chosen.has(k.id));
    const mode = catalog.modes.find((m) => m.id === "dinner_table")!;
    showPersonas(pair, mode);
  });
  render(app, h("main", { class: "screen" }, backBar(showHome), h("h1", {}, "Pick two debaters"), h("div", { class: "kid-grid" }, ...cards), go));
}

// ---------- mode / persona / topic ----------
function showModes(selected: Kid[]) {
  const modes = catalog.modes.filter((m) => m.kidCount === 1);
  render(
    app,
    h(
      "main",
      { class: "screen" },
      backBar(showHome),
      h("h1", {}, `Hi ${selected[0].name}! What do you want to do?`),
      h(
        "div",
        { class: "grid" },
        ...modes.map((m) =>
          h(
            "button",
            { class: "choice", onclick: () => showPersonas(selected, m) },
            h("span", { class: "emoji" }, m.emoji),
            h("strong", {}, m.name),
            h("span", { class: "muted small" }, m.description),
          ),
        ),
      ),
    ),
  );
}

function showPersonas(selected: Kid[], mode: Mode) {
  const allowed = new Set(catalog.personas.map((p) => p.id).filter((id) => selected.every((k) => k.personas.includes(id))));
  const back = () => (mode.kidCount === 2 ? showDinnerPick() : showModes(selected));
  const pick = (p: Persona) => {
    if (!allowed.has(p.id)) return toast("That one is locked. Ask a parent to unlock it!");
    showTopics(selected, mode, p);
  };
  render(
    app,
    h(
      "main",
      { class: "screen" },
      backBar(back),
      h("h1", {}, mode.kidCount === 2 ? "Who should moderate?" : "Who do you want to talk to?"),
      h(
        "div",
        { class: "grid" },
        ...catalog.personas.map((p) =>
          h(
            "button",
            { class: `choice ${p.id === mode.defaultPersona ? "suggested" : ""} ${allowed.has(p.id) ? "" : "locked"}`, onclick: () => pick(p) },
            h("span", { class: "emoji" }, allowed.has(p.id) ? p.emoji : "🔒"),
            h("strong", {}, p.name),
            h("span", { class: "muted small" }, p.tagline),
            p.id === mode.defaultPersona ? h("span", { class: "badge" }, "Great for this") : null,
          ),
        ),
      ),
    ),
  );
}

async function showTopics(selected: Kid[], mode: Mode, persona: Persona) {
  const back = () => showPersonas(selected, mode);
  const kidIds = selected.map((k) => k.id);
  if (mode.topicKind === "none") return startSession(selected, mode, persona, {});
  if (mode.topicKind === "subject") {
    const input = h("input", { class: "big-input", maxlength: "120", placeholder: "e.g. photosynthesis, fractions, the water cycle" }) as HTMLInputElement;
    const form = h(
      "form",
      { class: "card" },
      h("label", { class: "label" }, "What did you learn about recently?"),
      input,
      h("button", { class: "btn primary big", type: "submit" }, "Start teaching"),
    );
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (input.value.trim().length < 2) return toast("Type what you learned first.");
      startSession(selected, mode, persona, { subject: input.value.trim() });
    });
    render(app, h("main", { class: "screen" }, backBar(back), h("h1", {}, "Teach me something!"), form));
    input.focus();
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
  const list = h("div", { class: "grid" });
  const tabs = h("div", { class: "tabs" });
  const draw = () => {
    tabs.replaceChildren(
      ...["All", ...categories].map((c) =>
        h("button", { class: `tab ${c === active ? "active" : ""}`, onclick: () => ((active = c), draw()) }, c),
      ),
    );
    const shown = cards.filter((c) => active === "All" || c.category === active);
    list.replaceChildren(
      ...shown.map((c) =>
        h(
          "button",
          { class: "choice topic", onclick: () => startSession(selected, mode, persona, { contentId: c.id }) },
          h("span", { class: "badge soft" }, c.category),
          type === "headline" ? h("strong", { class: "headline" }, `“${c.text}”`) : h("strong", {}, c.title ?? ""),
          type === "headline" ? h("span", { class: "muted small" }, c.source ?? "") : h("span", { class: "muted small" }, (c.sides ?? []).join("  vs.  ")),
        ),
      ),
    );
  };
  const surprise = h(
    "button",
    {
      class: "btn",
      onclick: () => {
        const c = cards[Math.floor(Math.random() * cards.length)];
        if (c) startSession(selected, mode, persona, { contentId: c.id });
      },
    },
    "🎲 Surprise me",
  );
  const suggest = type === "topic" ? h("button", { class: "btn", onclick: () => showSuggest(selected[0], () => showTopics(selected, mode, persona)) }, "💡 Suggest a topic") : null;
  draw();
  render(app, h("main", { class: "screen" }, backBar(back), h("h1", {}, type === "headline" ? "Pick a headline to investigate" : "Pick a question"), h("div", { class: "row" }, surprise, suggest), tabs, list));
}

function showSuggest(kid: Kid, back: () => void) {
  const title = h("input", { class: "big-input", maxlength: "200", placeholder: "Your question, e.g. Should pizza be a vegetable?" }) as HTMLInputElement;
  const a = h("input", { class: "big-input", maxlength: "120", placeholder: "One side, e.g. Yes, it should" }) as HTMLInputElement;
  const b = h("input", { class: "big-input", maxlength: "120", placeholder: "Other side, e.g. No, it shouldn't" }) as HTMLInputElement;
  const form = h("form", { class: "card" }, h("label", { class: "label" }, "Your debate question"), title, a, b, h("button", { class: "btn primary big", type: "submit" }, "Send to a parent"));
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
  render(app, h("main", { class: "screen" }, backBar(back), h("h1", {}, "Suggest a topic"), form));
}

async function startSession(selected: Kid[], mode: Mode, persona: Persona, topic: { contentId?: number; subject?: string }) {
  player.unlock();
  try {
    const session = await send<Session>("POST", "/api/sessions", {
      kidIds: selected.map((k) => k.id),
      persona: persona.id,
      mode: mode.id,
      ...topic,
    });
    showSession(session, selected, mode, persona);
  } catch (err) {
    handleError(err);
  }
}

// ---------- session ----------
function showSession(session: Session, selected: Kid[], mode: Mode, persona: Persona) {
  let busy = false;
  let ended = false;
  let nextSpeakerId: number | null = selected[0].id;
  let currentBubble: HTMLElement | null = null;

  const stageLabel = h("span", { class: "stage" }, "Starting…");
  const dots = h("span", { class: "dots" });
  const transcript = h("div", { class: "transcript", "aria-live": "polite" });
  const status = h("div", { class: "status" }, "");
  const typeInput = h("input", { class: "type-input", placeholder: "Or type your answer…", maxlength: "500" }) as HTMLInputElement;
  const typeForm = h("form", { class: "type-form" }, typeInput, h("button", { class: "btn", type: "submit" }, "Send"));
  const finishBtn = h("button", { class: "btn ghost small", onclick: () => finish() }, "Finish & recap");

  const kidById = new Map(selected.map((k) => [k.id, k]));
  const talkButtons = selected.map((k) => {
    const b = h(
      "button",
      { class: "talk", style: `--kid:${k.color}`, "data-kid": String(k.id) },
      h("span", { class: "mic" }, "🎤"),
      h("span", { class: "talk-label" }, selected.length > 1 ? k.name : "Tap to talk"),
    ) as HTMLButtonElement;
    b.addEventListener("click", () => toggleTalk(k.id, b));
    return b;
  });
  const voiceIn = me.features.voiceInput && Recorder.supported();
  const controls = h("div", { class: "controls" }, voiceIn ? h("div", { class: "talk-row" }, ...talkButtons) : null, typeForm, h("div", { class: "row end" }, finishBtn));

  const extras: (HTMLElement | null)[] = [];
  if (session.topic.kind === "headline") {
    extras.push(h("div", { class: "headline-card" }, h("div", { class: "headline" }, `“${session.topic.text}”`), h("div", { class: "muted small" }, `Source: ${session.topic.source}`)));
  } else if (session.topic.kind === "opinion") {
    extras.push(h("div", { class: "topic-banner" }, session.title));
  } else if (session.topic.kind === "subject") {
    extras.push(h("div", { class: "topic-banner" }, `Teaching: ${session.title}`));
  }
  if (session.sides) {
    extras.push(
      h(
        "div",
        { class: "sides" },
        ...session.sides.map((s) => h("div", { class: "side", style: `--kid:${kidById.get(s.kidId)?.color ?? "#888"}` }, h("strong", {}, kidById.get(s.kidId)?.name ?? ""), h("span", {}, s.side))),
      ),
    );
  }

  render(
    app,
    h(
      "main",
      { class: "screen session" },
      h(
        "header",
        { class: "session-top" },
        h("button", { class: "btn ghost small", onclick: () => leave() }, "✕"),
        h("div", { class: "who" }, h("span", { class: "emoji" }, persona.emoji), h("strong", {}, persona.name)),
        h("div", { class: "progress" }, stageLabel, dots),
      ),
      ...extras,
      transcript,
      status,
      controls,
    ),
  );

  function leave() {
    player.stop();
    recorder.cancel();
    if (!ended && !confirm("Leave this session? You can start a new one anytime.")) return;
    goHome();
  }

  function setBusy(v: boolean, msg = "") {
    busy = v;
    status.textContent = msg;
    for (const b of talkButtons) b.disabled = v && !recorder.recording;
    typeInput.disabled = v;
    finishBtn.toggleAttribute("disabled", v);
  }

  function updateSpeaker() {
    for (const b of talkButtons) {
      const id = Number(b.dataset.kid);
      b.classList.toggle("next", selected.length > 1 && id === nextSpeakerId);
    }
    if (selected.length > 1 && nextSpeakerId && !ended) {
      status.textContent = `${kidById.get(nextSpeakerId)?.name}'s turn`;
    }
  }

  function addBubble(role: "kid" | "coach", text: string, kidId?: number) {
    const kid = kidId ? kidById.get(kidId) : undefined;
    const bubble = h(
      "div",
      { class: `bubble ${role}`, style: kid ? `--kid:${kid.color}` : "" },
      role === "kid" && selected.length > 1 ? h("span", { class: "speaker" }, kid?.name ?? "") : null,
      h("span", { class: "text" }, text),
    );
    transcript.append(bubble);
    bubble.scrollIntoView({ behavior: "smooth", block: "end" });
    return bubble.querySelector(".text") as HTMLElement;
  }

  function onEvent(e: TurnEvent) {
    switch (e.type) {
      case "kid":
        addBubble("kid", e.text, e.speakerKidId);
        status.textContent = "Thinking…";
        break;
      case "delta":
        if (!currentBubble) {
          currentBubble = addBubble("coach", "");
          status.textContent = "";
        }
        currentBubble.textContent += e.text;
        currentBubble.parentElement?.scrollIntoView({ block: "end" });
        break;
      case "audio":
        player.enqueue(e.seq, e.data);
        break;
      case "paused":
        currentBubble = addBubble("coach", e.text);
        currentBubble.parentElement?.classList.add("paused");
        break;
      case "done":
        if (currentBubble && e.text) currentBubble.textContent = e.text;
        currentBubble = null;
        stageLabel.textContent = e.stage.label;
        dots.replaceChildren(...Array.from({ length: e.stage.count }, (_, i) => h("i", { class: i <= e.stage.index ? "on" : "" })));
        nextSpeakerId = e.nextSpeakerId;
        if (e.ended) {
          ended = true;
          controls.replaceChildren(h("button", { class: "btn primary big", onclick: () => showEnd(session) }, mode.id === "dinner_table" ? "See the scores" : "All done!"));
        }
        break;
      case "error":
        toast(e.message);
        break;
    }
  }

  async function runStream(url: string, init: RequestInit, thinking: string) {
    setBusy(true, thinking);
    currentBubble = null;
    try {
      await stream(url, init, onEvent);
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
      updateSpeaker();
    }
  }

  async function toggleTalk(kidId: number, button: HTMLButtonElement) {
    player.unlock();
    if (recorder.recording) {
      button.classList.remove("recording");
      const blob = await recorder.stop();
      if (!blob) {
        setBusy(false);
        return toast("Tap once to start, talk, then tap again when you're done.");
      }
      await runStream(`/api/sessions/${session.id}/turn?speakerKidId=${kidId}`, { headers: { "Content-Type": blob.type.split(";")[0] }, body: blob }, "Listening…");
      return;
    }
    if (busy || ended) return;
    player.stop();
    try {
      await recorder.start();
      button.classList.add("recording");
      for (const b of talkButtons) if (b !== button) b.disabled = true;
      status.textContent = "Listening… tap again when you're done";
    } catch {
      toast("I can't use the microphone. Check permissions, or type instead.");
    }
  }

  typeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = typeInput.value.trim();
    if (!text || busy || ended) return;
    player.unlock();
    player.stop();
    typeInput.value = "";
    const speakerKidId = selected.length > 1 ? (nextSpeakerId ?? selected[0].id) : selected[0].id;
    await runStream(`/api/sessions/${session.id}/turn`, { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, speakerKidId }) }, "Thinking…");
  });

  async function finish() {
    if (busy || ended) return;
    player.stop();
    await runStream(`/api/sessions/${session.id}/finish`, {}, "Wrapping up…");
  }

  runStream(`/api/sessions/${session.id}/start`, {}, `${persona.name} is getting ready…`);
}

async function showEnd(session: Session) {
  player.stop();
  type Score = { name: string; total: number; reasons: number; evidence: number; responded: number; steelman: number; praise: string };
  let scores: Score[] | null = null;
  if (session.mode === "dinner_table") {
    try {
      const full = await get<{ scores: Score[] | null }>(`/api/sessions/${session.id}/scores`);
      scores = full.scores;
    } catch {
      scores = null;
    }
  }
  render(
    app,
    h(
      "main",
      { class: "screen center" },
      h(
        "div",
        { class: "card narrow" },
        h("div", { class: "logo" }, "🌟"),
        h("h1", {}, "Great thinking!"),
        scores
          ? h(
              "div",
              { class: "scores" },
              ...scores.map((s) =>
                h(
                  "div",
                  { class: "score" },
                  h("strong", {}, `${s.name}: ${s.total} points`),
                  h("span", { class: "muted small" }, `Reasons ${s.reasons} · Evidence ${s.evidence} · Responding ${s.responded} · Best-argument ${s.steelman}`),
                  h("span", {}, s.praise),
                ),
              ),
            )
          : h("p", { class: "muted" }, "Every question you answered made your thinking stronger."),
        h("button", { class: "btn primary big", onclick: () => goHome() }, "Back to start"),
      ),
    ),
  );
}

function backBar(onBack: () => void) {
  return h("div", { class: "backbar" }, h("button", { class: "btn ghost small", onclick: onBack }, "← Back"));
}

boot().catch(handleError);
