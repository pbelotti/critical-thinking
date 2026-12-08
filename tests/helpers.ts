import { buildApp } from "../src/server/app.js";
import { loadConfig, type Config } from "../src/server/config.js";
import { createDb, migrate, type Db } from "../src/server/db.js";
import { FakeLlm } from "../src/server/providers/llm.js";
import { FakeStt, FakeTts } from "../src/server/providers/speech.js";
import { Store } from "../src/server/store.js";

export const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5433/ct_test";

let db: Db | null = null;

export async function getDb(): Promise<Db> {
  if (!db) {
    db = createDb(TEST_DB);
    await migrate(db);
  }
  return db;
}

export async function resetDb(): Promise<Store> {
  const d = await getDb();
  await d.query("TRUNCATE turns, sessions, kids, content RESTART IDENTITY CASCADE");
  const store = new Store(d, "UTC");
  await store.seedStarterContent();
  return store;
}

export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    ...loadConfig(),
    databaseUrl: TEST_DB,
    familyPassword: "family-pw",
    parentPin: "4321",
    sessionSecret: "test-secret-test-secret-test-secret-123",
    anthropicApiKey: "",
    deepgramApiKey: "",
    elevenLabsApiKey: "",
    sessionMinutes: 10,
    forceFakeProviders: true,
    isProduction: false,
    ...overrides,
  };
}

export async function makeApp(overrides: Partial<Config> = {}) {
  const store = await resetDb();
  const llm = new FakeLlm();
  const stt = new FakeStt();
  const tts = new FakeTts();
  const cfg = testConfig(overrides);
  const { app, engine } = await buildApp({ cfg, store, llm, stt, tts, webDir: "/nonexistent" });
  return { app, engine, store, llm, stt, tts, cfg };
}

export async function closeDb() {
  if (db) await db.end();
  db = null;
}

export function parseNdjson(body: string) {
  return body
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l));
}
