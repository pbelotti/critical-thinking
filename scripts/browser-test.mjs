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
  const context = await browser.newContext({ ...devices["iPad (gen 7)"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(BASE);
  await page.getByPlaceholder("Family password").fill("family-pw");
  await page.getByRole("button", { name: "Unlock" }).click();
  await page.getByText("Who's thinking today?").waitFor();
  check(true, "family password unlocks the app");

  // Parent area: add two kids.
  await page.getByRole("link", { name: "👤 Parent area" }).click();
  await page.getByPlaceholder("Parent PIN").fill("4321");
  await page.getByRole("button", { name: "Enter" }).click();
  await page.getByRole("button", { name: "Kids" }).click();
  const addForm = page.locator("form.kid-form").last();
  await addForm.getByPlaceholder("First name").fill("Ana");
  await addForm.locator("select").first().selectOption("older");
  await addForm.getByRole("button", { name: "Add kid" }).click();
  await page.locator("form.kid-form").nth(1).waitFor();
  const addForm2 = page.locator("form.kid-form").last();
  await addForm2.getByPlaceholder("First name").fill("Leo");
  await addForm2.locator("select").nth(1).selectOption({ index: 1 });
  await addForm2.getByRole("button", { name: "Add kid" }).click();
  await page.locator("form.kid-form").nth(2).waitFor();
  check((await page.locator("form.kid-form").count()) === 3, "parent can add two kid profiles");
  await page.getByRole("button", { name: "Exit" }).click();

  // Kid flow: Ana -> Opinion defense -> Skeptic -> first card.
  await page.getByText("Ana", { exact: true }).click();
  await page.getByText("Opinion defense").click();
  await page.screenshot({ path: `${SHOTS}/personas.png` });
  await page.getByText("The Skeptic").click();
  await page.locator("button.choice.topic").first().click();
  await page.locator(".bubble.coach").first().waitFor();
  await page.waitForFunction(() => document.querySelector(".stage")?.textContent !== "Starting…");
  check(true, "session starts and the coach speaks first");
  check(await page.locator("button.talk").isVisible(), "tap-to-talk button is shown");

  await page.getByPlaceholder("Or type your answer…").fill("Dogs, because they are loyal.");
  await page.getByRole("button", { name: "Send" }).click();
  await page.locator(".bubble.kid").first().waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".bubble.coach").length >= 2);
  check(true, "typed answer gets a reply");
  await page.screenshot({ path: `${SHOTS}/session.png` });

  await page.getByRole("button", { name: "Finish & recap" }).click();
  await page.getByRole("button", { name: "All done!" }).waitFor();
  check(true, "finish gives a recap and ends the session");
  await page.getByRole("button", { name: "All done!" }).click();
  await page.getByRole("button", { name: "Back to start" }).click();

  // Dinner-table: two kids.
  await page.getByText("Dinner-table debate").click();
  await page.locator(".kid-card").nth(0).click();
  await page.locator(".kid-card").nth(1).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("The Skeptic").click();
  await page.locator("button.choice.topic").first().click();
  await page.locator(".sides .side").first().waitFor();
  check((await page.locator("button.talk").count()) === 2, "dinner-table shows a talk button per kid");
  await page.waitForFunction(() => document.querySelector("button.talk.next") !== null);
  check(true, "the next speaker's button is highlighted");
  await page.screenshot({ path: `${SHOTS}/dinner.png` });

  // Parent sees the sessions.
  await page.getByRole("button", { name: "✕" }).click();
  page.once("dialog", (d) => d.accept());
  await page.goto(`${BASE}/#/parent`);
  await page.locator(".session-item").first().waitFor();
  check((await page.locator(".session-item").count()) >= 2, "parent sees session history");
  await page.locator(".session-item").last().click();
  await page.locator(".transcript.parent .bubble").first().waitFor();
  check(true, "parent can open a transcript");
  await page.screenshot({ path: `${SHOTS}/parent.png` });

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
