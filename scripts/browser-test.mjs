// Clicks through the built app in a real browser with fake AI/speech providers.
// Usage: npm run build && npm run test:browser
// Needs a Postgres database (TEST_DATABASE_URL, default: local ct_test).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const PORT = 3998;
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS_DIR ?? "test-results";
mkdirSync(SHOTS, { recursive: true });

const server = spawn("node", ["dist/server/index.js"], {
  env: {
    ...process.env,
    PORT: String(PORT),
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5433/ct_test",
    FAKE_PROVIDERS: "1",
    FAMILY_PASSWORD: "family-pw",
    PARENT_PIN: "4321",
    SESSION_SECRET: "browser-test-secret-browser-test-secret",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`server did not start:\n${serverLog}`);
}

function check(cond, msg) {
  if (!cond) throw new Error(`FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

const browser = await chromium.launch();
try {
  await waitForServer();
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("dialog", (d) => d.accept());

  await page.goto(BASE);
  await page.screenshot({ path: `${SHOTS}/lock.png` });
  await page.getByPlaceholder("Family password").fill("family-pw");
  await page.getByRole("button", { name: "Let's go!" }).click();
  await page.getByText("Who's playing?").waitFor();
  check(true, "family password unlocks the app");

  // Parent area: add two kids (Ana older, Leo younger).
  await page.getByRole("link", { name: "👤 Parent area" }).click();
  await page.getByPlaceholder("Parent PIN").fill("4321");
  await page.getByRole("button", { name: "Enter" }).click();
  await page.getByRole("button", { name: "Kids" }).click();
  const addForm = page.locator("form.kid-form").last();
  await addForm.getByPlaceholder("First name").fill("Ana");
  await addForm.locator("select").first().selectOption("older");
  check(await addForm.getByRole("checkbox").isChecked(), "Devil's Advocate box follows the older level by default");
  await addForm.getByRole("button", { name: "Add kid" }).click();
  await page.locator("form.kid-form").nth(1).waitFor();
  const addForm2 = page.locator("form.kid-form").last();
  await addForm2.getByPlaceholder("First name").fill("Leo");
  await addForm2.locator("select").nth(1).selectOption({ index: 1 });
  check(!(await addForm2.getByRole("checkbox").isChecked()), "Devil's Advocate box is off for a younger kid");
  await addForm2.getByRole("button", { name: "Add kid" }).click();
  await page.locator("form.kid-form").nth(2).waitFor();
  check((await page.locator("form.kid-form").count()) === 3, "parent can add two kid profiles");
  // Block the Devil's Advocate for Ana (an older kid) and check it sticks.
  const anaForm = page.locator("form.kid-form").first();
  await anaForm.getByRole("checkbox").uncheck();
  await anaForm.getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(400);
  check(!(await page.locator("form.kid-form").first().getByRole("checkbox").isChecked()), "parent block on the Devil's Advocate is saved");
  await page.getByRole("button", { name: "Exit" }).click();

  // Kid flow: Ana -> hub -> Opinion defense -> Skeptic -> first card.
  await page.locator(".player-tile", { hasText: "Ana" }).waitFor();
  await page.screenshot({ path: `${SHOTS}/home.png` });
  await page.locator(".player-tile", { hasText: "Ana" }).click();
  await page.getByText("Pick a game").waitFor();
  check((await page.locator(".badge-chip").count()) === 14, "hub shows level, XP and the badge shelf");
  await page.screenshot({ path: `${SHOTS}/hub.png`, fullPage: true });
  await page.locator(".game-card", { hasText: "Opinion defense" }).click();
  await page.locator(".persona-card").first().waitFor();
  check(await page.locator(".persona-card", { hasText: "The Devil's Advocate" }).evaluate((el) => el.classList.contains("locked")), "blocked Devil's Advocate shows as locked to the kid");
  await page.screenshot({ path: `${SHOTS}/personas.png` });
  await page.locator(".persona-card", { hasText: "The Skeptic" }).click();
  await page.getByRole("radio", { name: "🇬🇧 British" }).click();
  await page.getByRole("radio", { name: "👨 Male" }).click();
  await page.getByRole("radio", { name: "🎧 Teenager" }).click();
  check((await page.locator(".persona-card.chosen svg rect").count()) >= 4, "teen coach art shows headphones");
  await page.getByRole("button", { name: "▶ Hear it" }).click();
  await page.getByRole("button", { name: "▶ Hear it" }).waitFor();
  await page.screenshot({ path: `${SHOTS}/voice.png`, fullPage: true });
  const created = page.waitForRequest((r) => r.url().endsWith("/api/sessions") && r.method() === "POST");
  await page.getByRole("button", { name: /Play with Teen Skeptic/ }).click();
  await page.locator(".topic-card").first().waitFor();
  await page.screenshot({ path: `${SHOTS}/topics.png` });
  await page.locator(".topic-card").first().click();
  const body = (await created).postDataJSON();
  check(JSON.stringify(body.voice) === JSON.stringify({ accent: "british", gender: "male", age: "teen" }), "chosen voice is sent with the new session");
  await page.locator(".bubble.coach").first().waitFor();
  await page.waitForFunction(() => document.querySelector(".stage-label")?.textContent !== "Warming up…");
  check(true, "session starts and the coach speaks first");
  check(await page.locator("button.mic").isVisible(), "big mic button is shown");
  check(await page.locator(".tug").isVisible(), "tug-of-war bar is shown");

  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByPlaceholder("Type your answer…").fill("Dogs, because they are loyal.");
  await page.getByRole("button", { name: "Send" }).click();
  await page.locator(".bubble.kid").first().waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".bubble.coach").length >= 2);
  check(true, "typed answer gets a reply");
  const knot = await page.locator(".tug-knot").evaluate((el) => el.style.left);
  check(knot === "42%", `referee pulled the rope toward the kid (knot at ${knot})`);
  await page.screenshot({ path: `${SHOTS}/session.png` });

  await page.getByRole("button", { name: "Finish and recap" }).click();
  await page.getByRole("button", { name: "🏆 See your results" }).waitFor();
  check(true, "finish gives a recap and ends the session");
  await page.getByRole("button", { name: "🏆 See your results" }).click();
  await page.locator(".xp-gain").first().waitFor();
  const gain = await page.locator(".xp-gain").first().textContent();
  check(/^\+\d+ XP$/.test(gain ?? ""), `recap shows XP earned (${gain})`);
  check((await page.locator(".new-badge").count()) >= 1, "recap shows a newly earned badge");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/recap.png`, fullPage: true });
  await page.getByRole("button", { name: "Play again" }).click();
  await page.locator(".persona-card").first().waitFor();
  check(true, "play again goes back to the same game's coach picker");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByText("Pick a game").waitFor();

  // Philosopher's Arena: topics -> topic -> debate card; timeline -> philosopher page -> debate -> recap.
  await page.locator(".game-card", { hasText: "Philosopher's Arena" }).click();
  await page.locator(".topic-tile").first().waitFor();
  const tiles = await page.locator(".topic-tile").count();
  check(tiles >= 8, `arena opens on big-question topics (${tiles})`);
  await page.screenshot({ path: `${SHOTS}/arena-topics.png`, fullPage: true });
  await page.locator(".topic-tile", { hasText: "Right & wrong" }).click();
  await page.locator(".debate-card").first().waitFor();
  check((await page.locator(".clash").count()) >= 1, "topic groups philosophers who disagree on the same question");
  check(((await page.locator(".debate-card .stance").first().textContent()) ?? "").length > 0, "debate cards show the philosopher's side");
  await page.screenshot({ path: `${SHOTS}/arena-topic.png`, fullPage: true });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("tab", { name: "🕰️ Timeline" }).click();
  await page.locator(".tl-item").first().waitFor();
  const phCount = await page.locator(".tl-item").count();
  check(phCount >= 100, `timeline lists the roster (${phCount})`);
  check((await page.locator(".tl-item svg").count()) === phCount, "every philosopher has a cartoon portrait");
  check((await page.locator(".tl-link").count()) >= 30, "timeline shows teacher, inspiration and rival links");
  await page.screenshot({ path: `${SHOTS}/philosophers.png` });
  await page.getByLabel("Search philosophers").fill("plato");
  await page.locator(".tl-card", { hasText: "Plato" }).first().click();
  await page.getByRole("heading", { name: "Plato" }).waitFor();
  check((await page.locator(".tl-link", { hasText: "Socrates" }).count()) >= 1, "philosopher page links to their teacher");
  await page.locator(".tl-link", { hasText: "Socrates" }).first().click();
  await page.getByRole("heading", { name: "Socrates" }).waitFor();
  check((await page.locator(".ph-facts", { hasText: "BCE" }).count()) === 1, "philosopher page shows when and where they lived");
  const tabs = await page.locator(".level-tabs .seg-btn").count();
  check(tabs >= 2, `level tabs are shown (${tabs})`);
  check(await page.locator(".own-q").isHidden(), "own-question form starts tucked away");
  await page.getByRole("button", { name: /Got your own question/ }).click();
  check(await page.locator(".own-q").isVisible(), "own-question link opens the form");
  await page.screenshot({ path: `${SHOTS}/philosopher.png`, fullPage: true });
  const phCreated = page.waitForRequest((r) => r.url().endsWith("/api/sessions") && r.method() === "POST");
  await page.locator(".debate-card .debate-go").first().click();
  const phBody = (await phCreated).postDataJSON();
  check(phBody.persona === "philosopher" && phBody.philosopherId === "socrates" && !!phBody.questionId, "⚔️ Debate starts with Socrates and the chosen question");
  await page.locator(".bubble.coach").first().waitFor();
  check((await page.locator(".coach-face svg").count()) === 1, "Socrates' portrait is the coach face");
  check((await page.locator(".tug", { hasText: "Socrates" }).count()) === 1, "tug-of-war names Socrates");
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByPlaceholder("Type your answer…").fill("I disagree, sometimes you have to act without being sure.");
  await page.getByRole("button", { name: "Send" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".bubble.coach").length >= 2);
  await page.screenshot({ path: `${SHOTS}/philosopher-session.png` });
  await page.getByRole("button", { name: "Finish and recap" }).click();
  await page.getByRole("button", { name: "🏆 See your results" }).click();
  await page.locator(".xp-gain").first().waitFor();
  check(true, "philosopher debate ends with the recap and XP");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/philosopher-recap.png`, fullPage: true });
  check((await page.locator(".recap-portrait svg, svg.recap-portrait").count()) === 1, "philosopher recap shows the portrait");
  check((await page.locator(".move-chip").count()) >= 1, "recap lists the kid's best moves");
  await page.getByRole("button", { name: "Play again" }).click();
  await page.locator(".topic-tile").first().waitFor();
  check((await page.locator(".topic-count", { hasText: "✓ 1" }).count()) === 1, "finished debate is ticked off on its topic");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByText("Pick a game").waitFor();
  await page.getByRole("button", { name: "Back", exact: true }).click();

  // Dinner-table: two kids.
  await page.locator(".versus-tile").click();
  await page.locator(".player-tile").nth(0).click();
  await page.locator(".player-tile").nth(1).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.locator(".persona-card", { hasText: "The Skeptic" }).click();
  await page.getByRole("button", { name: /Play with/ }).click();
  await page.locator(".topic-card").first().click();
  await page.locator(".side-tag").first().waitFor();
  check((await page.locator("button.mic").count()) === 2, "dinner-table shows a mic per kid");
  await page.waitForFunction(() => document.querySelector("button.mic.next") !== null);
  check(true, "the next speaker's mic is highlighted");
  await page.screenshot({ path: `${SHOTS}/dinner.png` });

  // Parent sees the sessions.
  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await page.getByText("Who's playing?").waitFor();
  await page.getByRole("link", { name: "👤 Parent area" }).click();
  const pin = page.getByPlaceholder("Parent PIN");
  await Promise.race([pin.waitFor(), page.locator(".session-item").first().waitFor()]);
  if (await pin.isVisible()) {
    await pin.fill("4321");
    await page.getByRole("button", { name: "Enter" }).click();
  }
  await page.locator(".session-item").first().waitFor();
  check((await page.locator(".session-item").count()) >= 2, "parent sees session history");
  await page.locator(".session-item").last().click();
  await page.locator(".transcript.parent .bubble").first().waitFor();
  check(true, "parent can open a transcript");
  check((await page.getByText("Referee: +2 to kid").count()) >= 1, "parent transcript shows referee calls");
  await page.screenshot({ path: `${SHOTS}/parent.png`, fullPage: true });

  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join("; ")}` : ""}`);
  console.log("Browser test passed.");
} catch (err) {
  console.error(err);
  console.error(serverLog.slice(-2000));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
