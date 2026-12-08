import { buildApp } from "./app.js";
import { configProblems, loadConfig } from "./config.js";
import { createDb, migrate } from "./db.js";
import { createLlm } from "./providers/llm.js";
import { createStt, createTts } from "./providers/speech.js";
import { Store } from "./store.js";
import { fetchAccountVoices, VoiceCatalog } from "./coach/voices.js";

async function main() {
  const cfg = loadConfig();
  const problems = configProblems(cfg);
  if (problems.length && cfg.isProduction) {
    console.error(`Configuration problems:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  const db = createDb(cfg.databaseUrl);
  await migrate(db);
  const store = new Store(db, process.env.APP_TIMEZONE || "America/Los_Angeles");
  await store.seedStarterContent();

  const llm = createLlm(cfg);
  const stt = createStt(cfg);
  const tts = createTts(cfg);
  const voices = new VoiceCatalog();
  const { app } = await buildApp({ cfg, store, llm, stt, tts, logger: true, voices });
  if (tts?.name === "elevenlabs" && cfg.elevenLabsApiKey) {
    fetchAccountVoices(cfg.elevenLabsApiKey)
      .then((list) => {
        voices.setVoices(list);
        app.log.info({ count: list.length, source: voices.source, accents: voices.accents().map((a) => a.id) }, "voice catalog loaded");
      })
      .catch((err) => app.log.warn({ err: String(err) }, "using built-in voice list"));
  }
  app.log.info(
    { llm: llm.name, stt: stt?.name ?? "off", tts: tts?.name ?? "off", problems },
    "critical-thinking coach starting",
  );

  const shutdown = async () => {
    await app.close();
    await db.end();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  await app.listen({ port: cfg.port, host: "0.0.0.0" });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
