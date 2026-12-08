import type { Config } from "../config.js";

export interface SttProvider {
  readonly name: string;
  transcribe(audio: Buffer, mimeType: string): Promise<string>;
}

export interface TtsProvider {
  readonly name: string;
  /** Returns MP3 audio for one sentence. */
  synthesize(text: string, voiceKey: string): Promise<Buffer>;
}

export class DeepgramStt implements SttProvider {
  readonly name = "deepgram";
  constructor(private apiKey: string, private model: string) {}

  async transcribe(audio: Buffer, mimeType: string): Promise<string> {
    const url = new URL("https://api.deepgram.com/v1/listen");
    url.searchParams.set("model", this.model);
    url.searchParams.set("smart_format", "true");
    url.searchParams.set("punctuate", "true");
    url.searchParams.set("language", "en");
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Token ${this.apiKey}`, "Content-Type": mimeType || "application/octet-stream" },
      body: new Uint8Array(audio),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      throw new Error(`Deepgram error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    const data = (await res.json()) as {
      results?: { channels?: { alternatives?: { transcript?: string }[] }[] };
    };
    return data.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
  }
}

export class ElevenLabsTts implements TtsProvider {
  readonly name = "elevenlabs";
  constructor(private apiKey: string, private model: string, private voices: Record<string, string>) {}

  async synthesize(text: string, voiceKey: string): Promise<Buffer> {
    // voiceKey is a persona id (mapped through config) or a voice id chosen by the kid.
    const voiceId = this.voices[voiceKey] ?? (/^[A-Za-z0-9]{12,40}$/.test(voiceKey) ? voiceKey : Object.values(this.voices)[0]);
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "xi-api-key": this.apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: this.model }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      throw new Error(`ElevenLabs error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}

export class FakeStt implements SttProvider {
  readonly name = "fake";
  constructor(public transcript = "I think dogs are better because they are loyal.") {}
  async transcribe(): Promise<string> {
    return this.transcript;
  }
}

export class FakeTts implements TtsProvider {
  readonly name = "fake";
  public spoken: { text: string; voice: string }[] = [];
  async synthesize(text: string, voiceKey: string): Promise<Buffer> {
    this.spoken.push({ text, voice: voiceKey });
    // Not real audio; the browser treats playback failures as text-only.
    return Buffer.from(`FAKE-MP3:${text}`);
  }
}

export function createStt(cfg: Config): SttProvider | null {
  if (cfg.forceFakeProviders) return new FakeStt();
  return cfg.deepgramApiKey ? new DeepgramStt(cfg.deepgramApiKey, cfg.deepgramModel) : null;
}

export function createTts(cfg: Config): TtsProvider | null {
  if (cfg.forceFakeProviders) return new FakeTts();
  return cfg.elevenLabsApiKey ? new ElevenLabsTts(cfg.elevenLabsApiKey, cfg.elevenLabsModel, cfg.voices) : null;
}
