import type { PersonaId } from "./personas.js";

/**
 * Coach voice choices: accent, gender and age (adult or teen).
 * Voices come from the ElevenLabs account's voice list (matched on its labels);
 * a built-in list of ElevenLabs premade voices is used if that list can't be loaded.
 */

export type VoiceGender = "female" | "male";
export type VoiceAge = "adult" | "teen";

export interface VoicePrefs {
  accent: string;
  gender: VoiceGender;
  age: VoiceAge;
}

export interface VoiceEntry {
  id: string;
  name: string;
  accent: string;
  gender: VoiceGender;
  /** ElevenLabs age label. */
  age: "young" | "middle_aged" | "old";
}

export const ACCENTS: { id: string; label: string; flag: string }[] = [
  { id: "american", label: "American", flag: "🇺🇸" },
  { id: "british", label: "British", flag: "🇬🇧" },
  { id: "australian", label: "Australian", flag: "🇦🇺" },
  { id: "irish", label: "Irish", flag: "🇮🇪" },
  { id: "indian", label: "Indian", flag: "🇮🇳" },
  { id: "scottish", label: "Scottish", flag: "🏴" },
];

/** ElevenLabs premade voices (fallback when the account's list can't be fetched). */
export const PREMADE_VOICES: VoiceEntry[] = [
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", accent: "american", gender: "female", age: "young" },
  { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", accent: "american", gender: "female", age: "middle_aged" },
  { id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", accent: "american", gender: "female", age: "young" },
  { id: "FGY2WhTYpPnrIDTdsKH5", name: "Laura", accent: "american", gender: "female", age: "young" },
  { id: "TX3LPaxmHKxFdv7VOQHJ", name: "Liam", accent: "american", gender: "male", age: "young" },
  { id: "bIHbv24MWmeRgasZH58o", name: "Will", accent: "american", gender: "male", age: "young" },
  { id: "cjVigY5qzO86Huf0OWal", name: "Eric", accent: "american", gender: "male", age: "middle_aged" },
  { id: "iP95p4xoKVk53GoZ742B", name: "Chris", accent: "american", gender: "male", age: "middle_aged" },
  { id: "nPczCjzI2devNBz1zQrb", name: "Brian", accent: "american", gender: "male", age: "middle_aged" },
  { id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice", accent: "british", gender: "female", age: "middle_aged" },
  { id: "pFZP5JQG7iQjIQuC4Bku", name: "Lily", accent: "british", gender: "female", age: "middle_aged" },
  { id: "JBFqnCBsd6RMkjVDRZzb", name: "George", accent: "british", gender: "male", age: "middle_aged" },
  { id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel", accent: "british", gender: "male", age: "middle_aged" },
  { id: "IKne3meq5aSn9XLyUdCD", name: "Charlie", accent: "australian", gender: "male", age: "young" },
];

export const DEFAULT_VOICE: Record<PersonaId, VoicePrefs> = {
  skeptic: { accent: "american", gender: "female", age: "adult" },
  detective: { accent: "british", gender: "male", age: "adult" },
  time_traveler: { accent: "british", gender: "female", age: "adult" },
  devils_advocate: { accent: "american", gender: "male", age: "adult" },
};

const ACCENT_ALIASES: Record<string, string> = {
  american: "american",
  us: "american",
  "en-us": "american",
  british: "british",
  english: "british",
  uk: "british",
  "en-gb": "british",
  australian: "australian",
  aussie: "australian",
  "en-au": "australian",
  irish: "irish",
  indian: "indian",
  "indian english": "indian",
  scottish: "scottish",
};

export function normalizeAccent(raw: unknown): string | null {
  const key = String(raw ?? "").trim().toLowerCase();
  return ACCENT_ALIASES[key] ?? null;
}

export function normalizeAge(raw: unknown): VoiceEntry["age"] {
  const a = String(raw ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (a === "young" || a === "teen" || a === "child") return "young";
  if (a === "old" || a === "senior") return "old";
  return "middle_aged";
}

/** Parses the ElevenLabs GET /v1/voices response into usable entries. */
export function parseVoiceList(data: unknown): VoiceEntry[] {
  const voices = (data as { voices?: unknown[] })?.voices ?? [];
  const out: VoiceEntry[] = [];
  for (const v of voices as { voice_id?: string; name?: string; labels?: Record<string, string> }[]) {
    const accent = normalizeAccent(v.labels?.accent);
    const gender = String(v.labels?.gender ?? "").toLowerCase();
    if (!v.voice_id || !accent || (gender !== "female" && gender !== "male")) continue;
    out.push({ id: v.voice_id, name: v.name ?? v.voice_id, accent, gender, age: normalizeAge(v.labels?.age) });
  }
  return out;
}

function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export class VoiceCatalog {
  private voices: VoiceEntry[] = PREMADE_VOICES;
  source: "premade" | "account" = "premade";

  setVoices(list: VoiceEntry[]): void {
    if (list.length) {
      this.voices = list;
      this.source = "account";
    }
  }

  all(): VoiceEntry[] {
    return this.voices;
  }

  /** Accents that have at least one voice, in display order. */
  accents(): typeof ACCENTS {
    const have = new Set(this.voices.map((v) => v.accent));
    return ACCENTS.filter((a) => have.has(a.id));
  }

  /**
   * Best voice for the preferences. Gender is kept whenever possible, then accent, then age.
   * Different coaches get different voices when several match equally well.
   */
  pick(prefs: VoicePrefs, persona: string): VoiceEntry {
    const ageRank = (v: VoiceEntry) =>
      prefs.age === "teen" ? { young: 0, middle_aged: 1, old: 2 }[v.age] : { middle_aged: 0, young: 1, old: 2 }[v.age];
    const score = (v: VoiceEntry) => (v.gender === prefs.gender ? 0 : 100) + (v.accent === prefs.accent ? 0 : 10) + ageRank(v);
    const best = Math.min(...this.voices.map(score));
    const ties = this.voices.filter((v) => score(v) === best);
    return ties[hash(persona) % ties.length];
  }

  /** How closely an exact match exists, so the UI can say "closest match". */
  exact(prefs: VoicePrefs): boolean {
    return this.voices.some(
      (v) => v.gender === prefs.gender && v.accent === prefs.accent && (prefs.age === "teen" ? v.age === "young" : v.age !== "young"),
    );
  }
}

export async function fetchAccountVoices(apiKey: string): Promise<VoiceEntry[]> {
  const res = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": apiKey },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`ElevenLabs voices ${res.status}`);
  return parseVoiceList(await res.json());
}

const ADULT_PREVIEW: Record<PersonaId, string> = {
  skeptic: "Hi! I'm the Skeptic. Tell me what you think, and I'll ask: how do you know?",
  detective: "Detective here. Every claim is a case. Shall we look for the evidence?",
  time_traveler: "Good heavens! I've just arrived from the year 1825. Would you explain your world to me?",
  devils_advocate: "I'm the Devil's Advocate. Whatever side you pick, I'll argue the other one. Ready?",
};

/** Teen sample lines in each place's own teen slang (a British teen wouldn't say "lowkey"). */
const TEEN_PREVIEW: Record<string, Record<PersonaId, string>> = {
  american: {
    skeptic: "Hey! I'm the Skeptic. Okay, real talk, what do you think? And how do you actually know?",
    detective: "Detective here. Every claim's a case, no cap. Let's go find the evidence.",
    time_traveler: "Whoa, I just got here from 1825. Lowkey confused. Can you explain your world to me?",
    devils_advocate: "I'm the Devil's Advocate. Pick a side, and I'll argue the other one. Bet you can't beat me!",
  },
  british: {
    skeptic: "Hiya! I'm the Skeptic. Right, so what do you reckon? And how do you actually know, innit?",
    detective: "Detective here. Every claim's a case, deffo. Let's go find the proper evidence.",
    time_traveler: "Hold on, I've just got here from 1825. This is mad. Can you explain your world to me?",
    devils_advocate: "I'm the Devil's Advocate. Pick a side, and I'll argue the other one. Fair play if you beat me!",
  },
  australian: {
    skeptic: "G'day! I'm the Skeptic. Righto, what do you reckon? And how do you actually know?",
    detective: "Detective here. Every claim's a case, legit. Let's go find the evidence, mate.",
    time_traveler: "Hang on, I just got here from 1825. Heaps confused. Can you explain your world to me?",
    devils_advocate: "I'm the Devil's Advocate. Pick a side and I'll argue the other one. Reckon you can beat me?",
  },
  irish: {
    skeptic: "Hiya! I'm the Skeptic. Go on so, what do you think? And how do you actually know?",
    detective: "Detective here. Every claim's a case, grand. Let's go find the evidence.",
    time_traveler: "Ah here, I've just landed from 1825. It's gas. Can you explain your world to me?",
    devils_advocate: "I'm the Devil's Advocate. Pick a side and I'll argue the other one. Fair play if you beat me!",
  },
  scottish: {
    skeptic: "Hiya! I'm the Skeptic. Right, see, what do you think? And how do you actually know?",
    detective: "Detective here. Every claim's a case, aye. Let's go find the evidence.",
    time_traveler: "Haud on, I've just got here from 1825. Pure confused. Can you explain your world to me?",
    devils_advocate: "I'm the Devil's Advocate. Pick a side and I'll argue the other one. Think you can beat me?",
  },
  indian: {
    skeptic: "Hey! I'm the Skeptic. Okay yaar, what do you think? And how do you actually know?",
    detective: "Detective here. Every claim's a case, pakka. Let's go find the evidence.",
    time_traveler: "Arre, wait, I just got here from 1825. Full on confused. Can you explain your world to me?",
    devils_advocate: "I'm the Devil's Advocate. Pick a side and I'll argue the other one. Think you can beat me?",
  },
};

export function previewLine(persona: PersonaId, prefs: Pick<VoicePrefs, "accent" | "age">): string {
  if (prefs.age !== "teen") return ADULT_PREVIEW[persona];
  return (TEEN_PREVIEW[prefs.accent] ?? TEEN_PREVIEW.american)[persona];
}
