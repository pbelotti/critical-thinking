// All configuration comes from environment variables (Railway "Variables" tab).
// Secrets are never logged.

function str(name: string, fallback = ""): string {
  const v = process.env[name];
  return v === undefined || v.trim() === "" ? fallback : v.trim();
}

function int(name: string, fallback: number): number {
  const n = Number.parseInt(str(name), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface Config {
  port: number;
  databaseUrl: string;
  familyPassword: string;
  parentPin: string;
  sessionSecret: string;
  anthropicApiKey: string;
  deepgramApiKey: string;
  elevenLabsApiKey: string;
  chatModel: string;
  chatEffort: Effort;
  utilityModel: string;
  sessionMinutes: number;
  deepgramModel: string;
  elevenLabsModel: string;
  voices: Record<string, string>;
  forceFakeProviders: boolean;
  isProduction: boolean;
}

const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

export function loadConfig(): Config {
  const effort = str("CHAT_EFFORT", "low") as Effort;
  const cfg: Config = {
    port: int("PORT", 3000),
    databaseUrl: str("DATABASE_URL", "postgres://postgres@localhost:5433/ct"),
    familyPassword: str("FAMILY_PASSWORD"),
    parentPin: str("PARENT_PIN"),
    sessionSecret: str("SESSION_SECRET"),
    anthropicApiKey: str("ANTHROPIC_API_KEY"),
    deepgramApiKey: str("DEEPGRAM_API_KEY"),
    elevenLabsApiKey: str("ELEVENLABS_API_KEY"),
    chatModel: str("CHAT_MODEL", "claude-opus-5-5"),
    chatEffort: EFFORTS.includes(effort) ? effort : "low",
    utilityModel: str("UTILITY_MODEL", "claude-haiku-5-5"),
    sessionMinutes: int("SESSION_MINUTES", 10),
    deepgramModel: str("DEEPGRAM_MODEL", "nova-3"),
    elevenLabsModel: str("ELEVENLABS_MODEL", "eleven_flash_v2_5"),
    // ElevenLabs premade voices; override per persona with env vars if a voice
    // is unavailable on your account.
    voices: {
      skeptic: str("ELEVENLABS_VOICE_SKEPTIC", "EXAVITQu4vr4xnSDxMaL"),
      detective: str("ELEVENLABS_VOICE_DETECTIVE", "onwK4e9ZLuTAKqWW03F9"),
      time_traveler: str("ELEVENLABS_VOICE_TIME_TRAVELER", "IKne3meq5aSn9XLyUdCD"),
      devils_advocate: str("ELEVENLABS_VOICE_DEVILS_ADVOCATE", "XB0fDUnXU5powFXDhCwa"),
    },
    forceFakeProviders: str("FAKE_PROVIDERS") === "1",
    isProduction: str("NODE_ENV") === "production",
  };
  return cfg;
}

export function configProblems(cfg: Config): string[] {
  const problems: string[] = [];
  if (!cfg.familyPassword) problems.push("FAMILY_PASSWORD is not set");
  if (!cfg.parentPin) problems.push("PARENT_PIN is not set");
  if (cfg.sessionSecret.length < 32) problems.push("SESSION_SECRET must be at least 32 characters");
  return problems;
}
