# Think It Through

A voice sparring partner that helps kids (about 10 to 14) practice critical thinking. It never gives the answer. It makes kids explain, defend and sometimes change their minds, then tells them what they did well. Parents get a summary of each session.

Inspired by AI "disagreeable classmate" tools used in business schools, rebuilt for kids at home.

## What's inside

**Personas** (any persona can run any activity):

| Persona | Style |
|---|---|
| 🤔 The Skeptic | Friendly doubter: "How do you know?" |
| 🔍 The Detective | Evidence hunter: "Fact or opinion?" |
| 🕰️ The Time Traveler | Just arrived from 1825; kids must explain from scratch |
| 😈 The Devil's Advocate | Always argues the other side (on by default for older kids; parents can allow or block it for each kid) |

**Activities:**

| Activity | What happens |
|---|---|
| 🛡️ Opinion defense | Pick a side, defend it through 3–5 challenge rounds |
| 🔄 Switch sides | Defend a side, then argue the opposite, then reflect |
| 🎓 Explain-it-back | Teach the coach something you learned; it probes for gaps |
| 🎩 Spot the trick | Find the reasoning trick (fallacy) hidden in each argument |
| 📰 Headline check | Investigate a headline or ad: who made it, what's missing |
| 🍽️ Dinner-table debate | Two kids, one device, scored on reasoning, not loudness |
| 🏛️ Philosopher's Arena | Debate a famous philosopher who defends their real view (see below) |

**Philosopher's Arena:** 117 philosophers, from Laozi and Socrates to Peter Singer and Byung-Chul Han, based on the thinkers covered by the *Philosophize This!* podcast. A few were left out because they are mainly novelists, very niche, or their topics don't suit kids.
- **🎯 Big questions** (the front door): 9 kid topics such as Right & wrong, Truth & knowing and Tech & the future. Inside a topic, "Pick your opponent" groups philosophers who answer the same question differently, and each debate card shows their side ("Kant says NEVER") with a ⚔️ Debate button. Finished debates get a ✓ and fill the topic's progress bar.
- **🕰️ Timeline**: every philosopher from oldest to newest, by era, with search, and 93 teacher / inspired-by / argued-with links you can tap to jump between them.
- **Philosopher page**: cartoon portrait drawn from their famous portraits or busts (`web/src/portrait.ts`), when and where they lived, big idea, fun fact, connections, and 3–4 debates at three levels (🌱 Starter, 🌿 Thinker, 🌳 Deep dive). Kids can also ask their own question.
- Each has a voice matched to their origin and age (Socrates is an elderly Greek man).

The philosopher always defends their real historical position. They may admit a point is strong, but they never switch sides. At the end they step out of character to explain what they really believed, a famous objection, and the kid's best move. Content lives in `src/server/coach/content/` (`philosophers-*.ts`, `question-tags.ts` for topics, sides and groups, `philosopher-links.ts` for the timeline; writing rules: `docs/philosopher-content-brief.md`).

**Philosopher voices:** each voice type (34 are used) is created once with ElevenLabs Voice Design from a written description, then reused. In the Parent area → Status, press **Create voices**. Your ElevenLabs API key needs the **Voices: Write** permission (and **Voices: Read** for the account voice list), and your plan needs enough custom voice slots. Until the voices are created, the closest standard voice is used.

**Content:** 117 philosophers with 363 questions, 30 debate questions, 11 fallacies (6 for younger kids), 25 made-up headlines and ads. Parents can add more; kids can suggest topics for a parent to approve.

**Safety:**
- A family password unlocks the app, and a separate parent PIN protects the parent area.
- Every kid message is checked in the background. If a kid mentions being hurt, unsafe or self-harm, the session stops and tells them to talk to a trusted adult, and the session is flagged for you.
- Personal information and upsetting content are flagged for you too.
- Kids pick from approved topics only.
- Sessions cap at 10 minutes, each kid has a daily-minutes cap, and the server rate-limits each device.
- Only text is stored, never audio.

**Game layer:**
- **Referee and debate score:** an independent referee (a separate small model call, not the coach) judges each exchange and moves the score bar toward the kid for good thinking moves (a reason, evidence, a fair version of the other side, changing their mind for a good reason, spotting a trick) or toward the coach when the kid dodges. In dinner-table mode the bar is kid against kid. It only shows progress and has no effect on the conversation. Parents see every call in the transcript.
- **XP, levels, streaks and 14 badges** per kid, worked out from session history. The recap shows stars, XP earned, level-ups and new badges, with confetti.
- **Custom characters:** each coach and game has its own illustration (vector art in `web/src/art.ts`, no image files).
- **Coach voice picker:** kids choose an accent, a female or male voice, and Adult or Teenager. Teen coaches ask the same questions but talk more casually, with clean teen slang now and then. The server reads the ElevenLabs account's voice list at startup and matches voices by their labels; if that fails it uses a built-in list of ElevenLabs premade voices. A "Hear it" button plays a short sample.
- A mobile-first design with a big mic button, an animated coach, sound effects (mute toggle) and support for reduced motion.

## How a turn works

1. The kid taps the talk button, speaks, and taps again when done. The browser records the audio.
2. The server turns the audio into text with Deepgram.
3. Claude writes the reply, streamed. The persona, activity, age level and current step build the prompt.
4. Each finished sentence is sent to ElevenLabs right away, so the first sentence plays while the rest is still being written.
5. Every turn records how long each step took. You can see this in the parent area under **Status**.

Typing always works as a fallback.

## Configuration (environment variables)

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Railway Postgres provides this |
| `FAMILY_PASSWORD` | yes | Unlocks the app on a device |
| `PARENT_PIN` | yes | Opens the parent area |
| `SESSION_SECRET` | yes | 32+ random characters; signs login cookies |
| `ANTHROPIC_API_KEY` | for real conversations | Without it a "practice robot" gives placeholder replies |
| `DEEPGRAM_API_KEY` | for voice input | Without it kids type |
| `ELEVENLABS_API_KEY` | for spoken replies | Without it replies are text only |
| `NODE_ENV` | recommended | `production` on Railway (secure cookies) |
| `CHAT_MODEL` | no | Default `claude-opus-5-5` |
| `CHAT_EFFORT` | no | Default `low` (fastest replies) |
| `UTILITY_MODEL` | no | Default `claude-haiku-5-5`, used for safety checks, summaries and scoring |
| `SESSION_MINUTES` | no | Default 10 |
| `APP_TIMEZONE` | no | Default `America/Los_Angeles`, used for daily caps |
| `ELEVENLABS_VOICE_SKEPTIC`, `_DETECTIVE`, `_TIME_TRAVELER`, `_DEVILS_ADVOCATE` | no | Override a persona's voice ID |

## Run locally

```bash
npm install
cp .env.example .env   # fill in values; needs a Postgres database
npm run build && node --env-file=.env dist/server/index.js
# or for development: npm run dev (server on :3000, web on :5173)
```

## Tests

```bash
npm test                    # unit, engine and API tests (fake AI/speech, needs Postgres)
npm run build && npm run test:browser   # clicks through the real app in Chromium
ANTHROPIC_API_KEY=... npm run eval:conversations [-- --quick]
```

The conversation eval runs every persona and activity pair against simulated kids (stubborn, shy, answer-seeking, off-topic, thoughtful, worried) on the real API. It grades each transcript against the coach's rules. It costs money, so use `--quick` for a 6-conversation sample.

## Deploy (Railway)

`railway.json` sets the build (`npm run build`), the start command (`npm start`) and a health check at `/api/health`. Add a Postgres database to the project, reference its `DATABASE_URL`, and set the variables above.
