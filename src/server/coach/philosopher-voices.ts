import type { Db } from "../db.js";
import type { VoiceCatalog, VoiceGender } from "./voices.js";

/**
 * Voice types for philosophers. Each is created once in ElevenLabs with Voice Design
 * (from the description) and then reused by every philosopher of that type.
 * Until a type is created, the closest built-in voice is used.
 */
export interface VoiceArchetype {
  key: string;
  label: string;
  gender: VoiceGender;
  /** Closest accent in the built-in voice list, for the fallback. */
  fallbackAccent: "american" | "british" | "australian";
  description: string;
}

const A = (key: string, label: string, gender: VoiceGender, fallbackAccent: VoiceArchetype["fallbackAccent"], description: string): VoiceArchetype => ({
  key,
  label,
  gender,
  fallbackAccent,
  description,
});

export const VOICE_ARCHETYPES: VoiceArchetype[] = [
  A("greek_old_m", "Elderly Greek man", "male", "british", "An elderly Greek man in his seventies with a warm, slightly gravelly, wise and playful voice. He speaks English with a clear Greek accent, at a calm, unhurried pace."),
  A("greek_m", "Greek man", "male", "british", "A Greek man in his fifties with a rich, confident, thoughtful voice. He speaks English with a clear Greek accent and a measured pace."),
  A("roman_old_m", "Elderly Roman (Italian) man", "male", "british", "An elderly Italian man in his sixties with a deep, calm, dignified voice, like a wise Roman statesman. He speaks English with a clear Italian accent, slowly and steadily."),
  A("chinese_old_m", "Elderly Chinese man", "male", "british", "An elderly Chinese man in his seventies with a gentle, soft-spoken, wise voice. He speaks English with a clear Mandarin Chinese accent, slowly and kindly."),
  A("indian_old_m", "Elderly Indian man", "male", "british", "An elderly Indian man in his sixties with a calm, warm, serene voice. He speaks English with a clear Indian accent at a peaceful pace."),
  A("arab_m", "Middle Eastern man (Arabic)", "male", "british", "A middle-aged Arab man in his fifties with a warm, scholarly, resonant voice. He speaks English with a clear Arabic accent, thoughtfully and precisely."),
  A("persian_m", "Persian man", "male", "british", "A middle-aged Persian man with a warm, learned, gentle voice. He speaks English with a clear Persian (Iranian) accent at a measured pace."),
  A("italian_m", "Italian man", "male", "british", "An Italian man in his fifties with a lively, sharp, expressive voice. He speaks English with a clear Italian accent."),
  A("spanish_m", "Spanish man", "male", "british", "A Spanish man in his fifties with a warm, serious, thoughtful voice. He speaks English with a clear Spanish (Castilian) accent."),
  A("french_old_m", "Elderly French man", "male", "british", "An elderly French man in his sixties with a refined, gentle, witty voice. He speaks English with a clear French accent, slowly and elegantly."),
  A("french_m", "French man", "male", "british", "A French man in his forties with an intense, intellectual, articulate voice. He speaks English with a clear French accent at a lively pace."),
  A("french_f", "French woman", "female", "british", "A French woman in her forties with a confident, clear, intellectual voice. She speaks English with a clear French accent."),
  A("german_old_m", "Elderly German man", "male", "british", "An elderly German man in his seventies with a precise, careful, kindly professor's voice. He speaks English with a clear German accent, slowly and exactly."),
  A("german_m", "German man", "male", "british", "A German man in his forties with a passionate, intense, deep voice. He speaks English with a clear German accent."),
  A("german_f", "German woman", "female", "british", "A German woman in her fifties with a thoughtful, firm, warm voice. She speaks English with a clear German accent at a measured pace."),
  A("austrian_m", "Austrian man", "male", "british", "An Austrian man in his fifties with a serious, precise, intense voice. He speaks English with a clear Austrian German accent."),
  A("dutch_m", "Dutch man", "male", "british", "A Dutch man in his forties with a calm, gentle, quiet voice. He speaks English with a clear Dutch accent."),
  A("danish_m", "Danish man", "male", "british", "A Danish man in his thirties with an earnest, ironic, lively voice. He speaks English with a clear Danish accent."),
  A("english_old_m", "Elderly English gentleman", "male", "british", "An elderly English gentleman in his seventies with a crisp, dry, polite upper-class British voice and Received Pronunciation, speaking at a measured pace."),
  A("english_m", "English man", "male", "british", "An English man in his forties with a clear, reasonable, friendly British voice and a standard southern English accent."),
  A("english_f", "English woman", "female", "british", "An English woman in her thirties with a bright, determined, articulate voice and a refined British accent."),
  A("scottish_m", "Scottish man", "male", "british", "A Scottish man in his fifties with a warm, good-humoured, clever voice and a clear Scottish accent."),
  A("irish_m", "Irish man", "male", "british", "An Irish man in his fifties with a gentle, kindly, thoughtful voice and a clear Irish accent."),
  A("american_old_m", "Elderly American man", "male", "american", "An elderly American man in his seventies with a warm, folksy, thoughtful voice and a standard American accent."),
  A("american_m", "American man", "male", "american", "An American man in his fifties with a calm, reasonable, professorial voice and a standard American accent."),
  A("american_f", "American woman", "female", "american", "An American woman in her fifties with a warm, sharp, confident voice and a standard American accent."),
  A("russian_m", "Russian man", "male", "british", "A Russian man in his fifties with a deep, intense, serious voice. He speaks English with a clear Russian accent."),
  A("slovenian_m", "Slovenian man", "male", "british", "A Slovenian man in his sixties with an energetic, excitable, slightly lisping voice. He speaks English quickly with a strong Slovenian accent."),
  A("korean_m", "Korean man", "male", "british", "A Korean man in his sixties with a soft, calm, quiet voice. He speaks English slowly with a Korean accent."),
  A("japanese_m", "Japanese man", "male", "british", "A Japanese man in his fifties with a calm, polite, reflective voice. He speaks English with a clear Japanese accent."),
  A("polish_m", "Polish man", "male", "british", "A Polish man in his sixties with a thoughtful, gentle, deep voice. He speaks English with a clear Polish accent."),
  A("brazilian_m", "Brazilian man", "male", "american", "A Brazilian man in his sixties with a warm, kind, passionate teacher's voice. He speaks English with a clear Brazilian Portuguese accent."),
  A("swedish_m", "Swedish man", "male", "british", "A Swedish man in his forties with a calm, precise, soft-spoken voice. He speaks English with a light Swedish accent."),
  A("australian_m", "Australian man", "male", "australian", "An Australian man in his seventies with a calm, gentle, reasonable voice and a clear Australian accent."),
  A("russian_f", "Russian-American woman", "female", "american", "A woman in her fifties with a firm, intense, confident voice. She speaks English with a strong Russian accent."),
  A("canadian_m", "Canadian man", "male", "american", "A Canadian man in his sixties with a lively, enthusiastic, professorial voice and a Canadian accent."),
];

const BY_KEY = new Map(VOICE_ARCHETYPES.map((a) => [a.key, a]));

export function getArchetype(key: string): VoiceArchetype {
  return BY_KEY.get(key) ?? VOICE_ARCHETYPES[0];
}

const SAMPLE_TEXT =
  "Hello, young friend. Sit with me a while. Tell me what you believe, and why you believe it, and together we shall see whether your reasons are strong enough to stand.";

export interface ProvisionStatus {
  running: boolean;
  done: number;
  total: number;
  error: string | null;
}

export class PhilosopherVoices {
  private ids = new Map<string, string>();
  status: ProvisionStatus = { running: false, done: 0, total: 0, error: null };

  constructor(
    private db: Db,
    private apiKey: string | undefined,
  ) {}

  async load(): Promise<void> {
    const { rows } = await this.db.query<{ archetype: string; voice_id: string }>("SELECT archetype, voice_id FROM philosopher_voices");
    this.ids = new Map(rows.map((r) => [r.archetype, r.voice_id]));
  }

  /** A designed voice if one exists, otherwise the closest built-in voice. */
  voiceFor(key: string, catalog: VoiceCatalog): { voiceId: string; designed: boolean } {
    const designed = this.ids.get(key);
    if (designed) return { voiceId: designed, designed: true };
    const a = getArchetype(key);
    return { voiceId: catalog.pick({ accent: a.fallbackAccent, gender: a.gender, age: "adult" }, key).id, designed: false };
  }

  list() {
    return VOICE_ARCHETYPES.map((a) => ({ key: a.key, label: a.label, ready: this.ids.has(a.key) }));
  }

  /** Creates any missing voices with ElevenLabs Voice Design, one after another. */
  async provision(keys: string[], fetchImpl: typeof fetch = fetch): Promise<void> {
    if (this.status.running) return;
    if (!this.apiKey) {
      this.status = { running: false, done: 0, total: 0, error: "No ElevenLabs API key is set." };
      return;
    }
    const todo = keys.filter((k) => !this.ids.has(k));
    this.status = { running: true, done: 0, total: todo.length, error: null };
    try {
      for (const key of todo) {
        const a = getArchetype(key);
        const design = await this.call(fetchImpl, "/v1/text-to-voice/design", { voice_description: a.description, text: SAMPLE_TEXT });
        const generated = (design as { previews?: { generated_voice_id?: string }[] }).previews?.[0]?.generated_voice_id;
        if (!generated) throw new Error(`No preview came back for ${a.label}.`);
        const created = await this.call(fetchImpl, "/v1/text-to-voice", {
          voice_name: `Think It Through: ${a.label}`,
          voice_description: a.description,
          generated_voice_id: generated,
        });
        const voiceId = (created as { voice_id?: string }).voice_id;
        if (!voiceId) throw new Error(`ElevenLabs didn't save the voice for ${a.label}.`);
        await this.db.query(
          "INSERT INTO philosopher_voices (archetype, voice_id) VALUES ($1, $2) ON CONFLICT (archetype) DO UPDATE SET voice_id = EXCLUDED.voice_id, created_at = now()",
          [key, voiceId],
        );
        this.ids.set(key, voiceId);
        this.status.done++;
      }
    } catch (err) {
      this.status.error = err instanceof Error ? err.message : String(err);
    } finally {
      this.status.running = false;
    }
  }

  private async call(fetchImpl: typeof fetch, path: string, body: unknown): Promise<unknown> {
    const res = await fetchImpl(`https://api.elevenlabs.io${path}`, {
      method: "POST",
      headers: { "xi-api-key": this.apiKey!, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      if (res.status === 401 || res.status === 403) {
        throw new Error(`ElevenLabs refused (${res.status}). Your API key needs the "Voices: Write" permission (and "Text to Voice" access) to create voices. Details: ${text}`);
      }
      throw new Error(`ElevenLabs error ${res.status}: ${text}`);
    }
    return res.json();
  }
}
