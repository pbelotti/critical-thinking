import { ApiError, get, send } from "./api";
import { h, render, toast } from "./dom";

interface Kid {
  id: number;
  name: string;
  level: "younger" | "older";
  color: string;
  dailyMinutesCap: number;
  allowedPersonas: Record<string, boolean>;
}
interface Summary {
  summary: string;
  strengths: string[];
  growth: string[];
  dinnerQuestion: string;
}
interface Score {
  name: string;
  total: number;
  reasons: number;
  evidence: number;
  responded: number;
  steelman: number;
  praise: string;
}
interface SessionItem {
  id: number;
  kidIds: number[];
  persona: string;
  mode: string;
  title: string;
  coach?: string;
  startedAt: string;
  endedAt: string | null;
  summary: Summary | null;
  scores: Score[] | null;
  flagged: boolean;
}
interface Turn {
  id: number;
  role: "kid" | "coach";
  speakerKidId: number | null;
  text: string;
  stage: string | null;
  sttMs: number | null;
  llmFirstTokenMs: number | null;
  ttsFirstAudioMs: number | null;
  safety: { flag: string; note: string } | null;
  referee: { pull: string; points: number; move: string; comment: string; rope: number; delta: number } | null;
}
interface ContentItem {
  id: number;
  type: "topic" | "headline";
  level: string;
  category: string;
  body: { title?: string; sides?: string[]; text?: string; source?: string };
  source: "starter" | "parent" | "kid";
  approved: boolean;
  suggestedBy: number | null;
}

const MODE_NAMES: Record<string, string> = {
  opinion_defense: "🛡️ Opinion defense",
  switch_sides: "🔄 Switch sides",
  explain_back: "🎓 Explain-it-back",
  spot_trick: "🎩 Spot the trick",
  headline_check: "📰 Headline check",
  dinner_table: "🍽️ Dinner-table",
  philosopher_arena: "🏛️ Philosopher's Arena",
};
const PERSONA_NAMES: Record<string, string> = {
  skeptic: "The Skeptic",
  detective: "The Detective",
  time_traveler: "The Time Traveler",
  devils_advocate: "The Devil's Advocate",
};
const COLORS = ["#4f7cff", "#ff6b6b", "#2bb673", "#f59f00", "#9b59b6", "#00a8a8"];

type Tab = "sessions" | "kids" | "content" | "settings";

export async function renderParent(root: HTMLElement, opts: { onExit: () => void }): Promise<void> {
  const me = await get<{ parent: boolean }>("/api/me");
  if (!me.parent) return pinScreen(root, opts);
  let tab: Tab = "sessions";
  let kids: Kid[] = [];

  const body = h("div", { class: "parent-body" });
  const tabs = h("nav", { class: "tabs" });

  async function draw() {
    tabs.replaceChildren(
      ...(["sessions", "kids", "content", "settings"] as Tab[]).map((t) =>
        h("button", { class: `tab ${t === tab ? "active" : ""}`, onclick: () => ((tab = t), draw()) }, { sessions: "Sessions", kids: "Kids", content: "Topics & headlines", settings: "Status" }[t]),
      ),
    );
    try {
      kids = await get<Kid[]>("/api/parent/kids");
      body.replaceChildren(h("p", { class: "muted" }, "Loading…"));
      if (tab === "sessions") await sessionsTab();
      if (tab === "kids") kidsTab();
      if (tab === "content") await contentTab();
      if (tab === "settings") await statusTab();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return pinScreen(root, opts);
      toast(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const kidName = (id: number | null) => kids.find((k) => k.id === id)?.name ?? "Kid";

  // ----- sessions -----
  async function sessionsTab() {
    const sessions = await get<SessionItem[]>("/api/parent/sessions");
    if (!sessions.length) {
      body.replaceChildren(h("p", { class: "card" }, "No sessions yet. They'll show up here with a summary after each one."));
      return;
    }
    body.replaceChildren(
      ...sessions.map((s) =>
        h(
          "button",
          { class: `session-item ${s.flagged ? "flagged" : ""}`, onclick: () => sessionDetail(s.id) },
          h(
            "div",
            { class: "row between" },
            h("strong", {}, `${s.kidIds.map(kidName).join(" & ")} · ${MODE_NAMES[s.mode] ?? s.mode}`),
            h("span", { class: "muted small" }, new Date(s.startedAt).toLocaleString()),
          ),
          h("div", {}, s.title),
          s.flagged ? h("div", { class: "flag" }, "⚠️ Flagged for a look") : null,
          s.summary ? h("div", { class: "muted small" }, s.summary.summary) : h("div", { class: "muted small" }, s.endedAt ? "Summary on its way…" : "In progress or left early"),
        ),
      ),
    );
  }

  async function sessionDetail(id: number) {
    const s = await get<SessionItem & { turns: Turn[] }>(`/api/parent/sessions/${id}`);
    const lat = s.turns.filter((t) => t.role === "coach" && t.llmFirstTokenMs !== null);
    const median = (xs: number[]) => (xs.length ? xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)] : null);
    const llm = median(lat.map((t) => t.llmFirstTokenMs!));
    const tts = median(lat.filter((t) => t.ttsFirstAudioMs !== null).map((t) => t.ttsFirstAudioMs!));
    body.replaceChildren(
      h("button", { class: "btn ghost small", onclick: () => draw() }, "← All sessions"),
      h(
        "div",
        { class: "card" },
        h("h2", {}, s.title),
        h("p", { class: "muted" }, `${s.kidIds.map(kidName).join(" & ")} · ${MODE_NAMES[s.mode] ?? s.mode} · ${s.coach ?? PERSONA_NAMES[s.persona]} · ${new Date(s.startedAt).toLocaleString()}`),
        s.summary
          ? h(
              "div",
              { class: "summary" },
              h("p", {}, s.summary.summary),
              h("p", {}, h("strong", {}, "Strengths: "), s.summary.strengths.join("; ")),
              h("p", {}, h("strong", {}, "To work on: "), s.summary.growth.join("; ")),
              h("p", { class: "dinner-q" }, "🍽️ Ask at dinner: ", h("em", {}, s.summary.dinnerQuestion)),
            )
          : null,
        s.scores
          ? h("div", { class: "scores" }, ...s.scores.map((sc) => h("div", { class: "score" }, h("strong", {}, `${sc.name}: ${sc.total} pts`), h("span", { class: "muted small" }, `Reasons ${sc.reasons} · Evidence ${sc.evidence} · Responding ${sc.responded} · Best-argument ${sc.steelman}`), h("span", {}, sc.praise))))
          : null,
        h("p", { class: "muted small" }, `Typical wait before the reply starts: ${llm ?? "–"} ms to first words, ${tts ?? "–"} ms to first sound.`),
      ),
      h(
        "div",
        { class: "transcript parent" },
        ...s.turns.map((t) =>
          h(
            "div",
            { class: `bubble ${t.role}` },
            h("span", { class: "speaker" }, t.role === "coach" ? (s.coach ?? PERSONA_NAMES[s.persona]) : kidName(t.speakerKidId)),
            h("span", { class: "text" }, t.text),
            t.safety && t.safety.flag !== "none" ? h("span", { class: "flag" }, `⚠️ ${t.safety.flag.replace("_", " ")}: ${t.safety.note}`) : null,
            t.referee ? h("span", { class: "muted small" }, `🏳️ Referee: +${t.referee.points} to ${refereeTarget(t.referee.pull)} (${t.referee.move.replace(/_/g, " ")}) · score ${t.referee.rope > 0 ? "+" : ""}${t.referee.rope}`) : null,
          ),
        ),
      ),
    );
  }

  function refereeTarget(pull: string) {
    if (pull === "kid") return "kid";
    if (pull === "coach") return "coach";
    return kidName(Number(pull));
  }

  // ----- kids -----
  function kidsTab() {
    body.replaceChildren(
      ...kids.map((k) => kidForm(k)),
      h("h2", {}, "Add a kid"),
      kidForm(null),
      h("p", { class: "muted small" }, "Use first names only. Kids see the app after the family password; this area needs your PIN."),
    );
  }

  function kidForm(k: Kid | null) {
    const name = h("input", { value: k?.name ?? "", placeholder: "First name", maxlength: "30" }) as HTMLInputElement;
    const level = h(
      "select",
      {},
      h("option", { value: "younger", ...(k?.level === "younger" ? { selected: true } : {}) }, "Younger (about 10–11): gentler"),
      h("option", { value: "older", ...(k?.level === "older" ? { selected: true } : {}) }, "Older (about 12–14): harder"),
    ) as HTMLSelectElement;
    const cap = h("input", { type: "number", min: "5", max: "240", value: String(k?.dailyMinutesCap ?? 30) }) as HTMLInputElement;
    const defaultColor = k?.color ?? COLORS[kids.length % COLORS.length];
    const color = h("select", {}, ...COLORS.map((c) => h("option", { value: c, ...(defaultColor === c ? { selected: true } : {}), style: `color:${c}` }, `● ${c}`))) as HTMLSelectElement;
    // New kids follow the level's default (older: allowed, younger: not) until the parent touches the box.
    const allowDevil = h("input", { type: "checkbox", ...((k ? k.allowedPersonas.devils_advocate : false) ? { checked: true } : {}) }) as HTMLInputElement;
    let devilTouched = !!k;
    allowDevil.addEventListener("change", () => (devilTouched = true));
    level.addEventListener("change", () => {
      if (!devilTouched) allowDevil.checked = level.value === "older";
    });
    if (!k) allowDevil.checked = level.value === "older";
    const save = async (e: Event) => {
      e.preventDefault();
      const payload = {
        name: name.value,
        level: level.value,
        color: color.value,
        dailyMinutesCap: Number(cap.value),
        allowedPersonas: { devils_advocate: allowDevil.checked },
      };
      try {
        if (k) await send("PUT", `/api/parent/kids/${k.id}`, payload);
        else await send("POST", "/api/parent/kids", payload);
        toast("Saved.");
        draw();
      } catch (err) {
        toast(err instanceof Error ? err.message : "Couldn't save.");
      }
    };
    const remove = async () => {
      if (!k || !confirm(`Delete ${k.name}'s profile? Their past sessions stay in the history.`)) return;
      await send("DELETE", `/api/parent/kids/${k.id}`);
      draw();
    };
    const form = h(
      "form",
      { class: "card kid-form" },
      h("label", {}, "Name", name),
      h("label", {}, "Level", level),
      h("label", {}, "Daily minutes", cap),
      h("label", {}, "Color", color),
      h("label", { class: "check" }, allowDevil, "Allow The Devil's Advocate (argues the opposite side; on by default for older kids)"),
      h("div", { class: "row" }, h("button", { class: "btn primary", type: "submit" }, k ? "Save" : "Add kid"), k ? h("button", { class: "btn ghost", type: "button", onclick: remove }, "Delete") : null),
    );
    form.addEventListener("submit", save);
    return form;
  }

  // ----- content -----
  async function contentTab() {
    const items = await get<ContentItem[]>("/api/parent/content");
    const pending = items.filter((c) => c.source === "kid" && !c.approved);
    const mine = items.filter((c) => c.source !== "starter" && !(c.source === "kid" && !c.approved));
    const describe = (c: ContentItem) => (c.type === "topic" ? `${c.body.title} (${(c.body.sides ?? []).join(" vs. ")})` : `“${c.body.text}” (${c.body.source})`);

    const topicTitle = h("input", { placeholder: "Question, e.g. Should we get a family dog?", maxlength: "200" }) as HTMLInputElement;
    const sideA = h("input", { placeholder: "Side A", maxlength: "120" }) as HTMLInputElement;
    const sideB = h("input", { placeholder: "Side B", maxlength: "120" }) as HTMLInputElement;
    const topicOlder = h("input", { type: "checkbox" }) as HTMLInputElement;
    const topicForm = h("form", { class: "card" }, h("h3", {}, "Add a debate question"), topicTitle, sideA, sideB, h("label", { class: "check" }, topicOlder, "Older kids only"), h("button", { class: "btn primary", type: "submit" }, "Add question"));
    topicForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await addContent({ type: "topic", level: topicOlder.checked ? "older" : "all", category: "Family", title: topicTitle.value, sides: [sideA.value, sideB.value] });
    });

    const hlText = h("input", { placeholder: "Headline or ad claim", maxlength: "300" }) as HTMLInputElement;
    const hlSource = h("input", { placeholder: "Where it's from, e.g. A cereal box", maxlength: "200" }) as HTMLInputElement;
    const hlNotes = h("textarea", { placeholder: "Optional notes for the coach: what's missing or tricky (kids don't see this)", maxlength: "500" }) as HTMLTextAreaElement;
    const hlOlder = h("input", { type: "checkbox" }) as HTMLInputElement;
    const hlForm = h("form", { class: "card" }, h("h3", {}, "Add a headline to investigate"), hlText, hlSource, hlNotes, h("label", { class: "check" }, hlOlder, "Older kids only"), h("button", { class: "btn primary", type: "submit" }, "Add headline"));
    hlForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await addContent({ type: "headline", level: hlOlder.checked ? "older" : "all", category: "Parent-added", text: hlText.value, source: hlSource.value, notes: hlNotes.value });
    });

    body.replaceChildren(
      h("h2", {}, `Kid suggestions waiting (${pending.length})`),
      pending.length
        ? h(
            "div",
            {},
            ...pending.map((c) =>
              h(
                "div",
                { class: "card row between" },
                h("span", {}, `${kidName(c.suggestedBy)}: ${describe(c)}`),
                h(
                  "span",
                  { class: "row" },
                  h("button", { class: "btn primary small", onclick: () => approve(c.id) }, "Approve"),
                  h("button", { class: "btn ghost small", onclick: () => remove(c.id) }, "Decline"),
                ),
              ),
            ),
          )
        : h("p", { class: "muted" }, "Nothing waiting."),
      topicForm,
      hlForm,
      h("h2", {}, "Added by your family"),
      mine.length
        ? h("div", {}, ...mine.map((c) => h("div", { class: "card row between" }, h("span", {}, describe(c)), h("button", { class: "btn ghost small", onclick: () => remove(c.id) }, "Remove"))))
        : h("p", { class: "muted" }, "None yet. Starter cards are always available."),
      h("p", { class: "muted small" }, `${items.filter((c) => c.source === "starter").length} starter cards are built in. New content is checked against the topic rules before kids see it.`),
    );
  }

  async function addContent(payload: unknown) {
    try {
      await send("POST", "/api/parent/content", payload);
      toast("Added.");
      draw();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't add.");
    }
  }
  async function approve(id: number) {
    await send("PATCH", `/api/parent/content/${id}`, { approved: true });
    draw();
  }
  async function remove(id: number) {
    await send("DELETE", `/api/parent/content/${id}`);
    draw();
  }

  // ----- status -----
  async function philosopherVoicesCard(): Promise<HTMLElement> {
    type V = { key: string; label: string; ready: boolean; description: string; philosophers: string[] };
    type R = { status: { running: boolean; done: number; total: number; error: string | null }; voices: V[] };
    const card = h("div", { class: "card" });
    const draw = async () => {
      let data: R;
      try {
        data = await get<R>("/api/parent/philosopher-voices");
      } catch {
        card.replaceChildren(h("h3", {}, "Philosopher voices"), h("p", { class: "muted" }, "Couldn't load."));
        return;
      }
      const ready = data.voices.filter((v) => v.ready).length;
      const btn = h("button", { class: "btn primary small", disabled: data.status.running }, data.status.running ? `Creating… ${data.status.done}/${data.status.total}` : ready === data.voices.length ? "All voices ready" : `Create ${data.voices.length - ready} voices`) as HTMLButtonElement;
      if (ready === data.voices.length) btn.disabled = true;
      btn.addEventListener("click", async () => {
        try {
          await send("POST", "/api/parent/philosopher-voices/create");
          setTimeout(draw, 1500);
        } catch (err) {
          toast(err instanceof Error ? err.message : "Couldn't start.");
        }
      });
      card.replaceChildren(
        h("h3", {}, "Philosopher voices"),
        h(
          "p",
          { class: "muted small" },
          `Each philosopher speaks with a voice that matches where and when they lived (for example an elderly Greek man for Socrates). These voices are created once in your ElevenLabs account with Voice Design and then reused. Until then, the closest standard voice is used. ${ready} of ${data.voices.length} ready. This uses ${data.voices.length} custom voice slots in ElevenLabs, and your API key needs the "Voices: Write" permission.`,
        ),
        btn,
        h("p", { class: "flag" }, data.status.error ?? ""),
        h(
          "details",
          {},
          h("summary", {}, "See all voice types"),
          h("ul", {}, ...data.voices.map((v) => h("li", {}, `${v.ready ? "✅" : "⚪"} ${v.label}: ${v.philosophers.join(", ")}`))),
        ),
      );
      if (data.status.running) setTimeout(draw, 4000);
    };
    await draw();
    return card;
  }

  async function statusTab() {
    const [health, stats] = await Promise.all([
      get<{ providers: { llm: string; stt: string | null; tts: string | null }; problems: string[] }>("/api/health"),
      get<{ sttMs: number | null; llmMs: number | null; ttsMs: number | null; turns: number }>("/api/parent/stats"),
    ]);
    const ok = (v: string | null, label: string) => h("li", {}, v && v !== "fake" ? `✅ ${label}: ${v}` : `⚪ ${label}: not set up${v === "fake" ? " (practice robot)" : ""}`);
    body.replaceChildren(
      h(
        "div",
        { class: "card" },
        h("h3", {}, "Services"),
        h("ul", {}, ok(health.providers.llm, "AI coach"), ok(health.providers.stt, "Speech to text"), ok(health.providers.tts, "Voices")),
        health.problems.length ? h("p", { class: "flag" }, health.problems.join(". ")) : null,
      ),
      h(
        "div",
        { class: "card" },
        h("h3", {}, "Speed (last 7 days, typical)"),
        h("ul", {}, h("li", {}, `Speech to text: ${stats.sttMs ?? "–"} ms`), h("li", {}, `First words from the coach: ${stats.llmMs ?? "–"} ms`), h("li", {}, `First sound: ${stats.ttsMs ?? "–"} ms`), h("li", {}, `Coach replies: ${stats.turns}`)),
        h("p", { class: "muted small" }, "Times are measured from when the kid stops talking. Target: about 1.5 seconds to first sound."),
      ),
      await philosopherVoicesCard(),
      h(
        "button",
        {
          class: "btn ghost",
          onclick: async () => {
            await send("POST", "/api/logout");
            location.hash = "";
            location.reload();
          },
        },
        "Lock this device (sign out)",
      ),
    );
  }

  render(root, h("main", { class: "screen parent" }, h("header", { class: "top row between" }, h("h1", {}, "Parent area"), h("button", { class: "btn ghost small", onclick: opts.onExit }, "Exit")), tabs, body));
  draw();
}

function pinScreen(root: HTMLElement, opts: { onExit: () => void }) {
  const pin = h("input", { type: "password", inputmode: "numeric", placeholder: "Parent PIN", class: "big-input", autocomplete: "off" }) as HTMLInputElement;
  const form = h("form", { class: "card narrow" }, h("div", { class: "logo" }, "👤"), h("h1", {}, "Parent area"), pin, h("button", { class: "btn primary big", type: "submit" }, "Enter"), h("button", { class: "btn ghost", type: "button", onclick: opts.onExit }, "Back"));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await send("POST", "/api/parent/login", { pin: pin.value });
      renderParent(root, opts);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Wrong PIN.");
    }
  });
  render(root, h("main", { class: "screen center" }, form));
  pin.focus();
}
