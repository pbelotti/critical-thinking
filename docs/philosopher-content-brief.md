# Writing philosopher content for Philosopher's Arena

The kids' app "Think It Through" (ages about 10 to 14) has a game where a kid debates a famous philosopher. An AI plays the philosopher and always defends the philosopher's REAL historical view; the kid tries to find holes in it. Your content is the briefing the AI uses, plus what the kid sees on screen.

Types: `src/server/coach/philosophers.ts` (`Philosopher`, `PhilosopherQuestion`, `PortraitLook`). Write one file exporting an array, e.g.

```ts
import type { Philosopher } from "../philosophers.js";

export const PHILOSOPHERS_A: Philosopher[] = [
  {
    id: "socrates",
    name: "Socrates",
    years: "470–399 BCE",
    born: -470,
    place: "Athens, Greece",
    era: "Ancient",
    idea: "The wisest person is the one who knows how much they don't know.",
    fact: "He never wrote a single book. We know him from his student Plato.",
    style: "Playful and curious. Answers questions with more questions, pretends to know nothing, uses everyday examples like shoemakers and horse trainers, and gently leads people to spot contradictions in what they said.",
    voice: "greek_old_m",
    look: { skin: "olive", hair: "bald_fringe", hairColor: "grey", beard: "bushy", nose: "snub", brows: "bushy", outfit: "toga", outfitColor: "#f1ead8", bg: "#cfe3ff" },
    questions: [
      { id: "socrates-know-nothing", level: 1, question: "Is it smart to admit you don't know something?", position: "Yes. I believe the wisest person is the one who knows they don't know, because only then can they start learning.", argument: "The oracle said I was the wisest man in Athens. I tested experts, politicians and poets, and found they thought they knew things they didn't. My only advantage was that I knew my ignorance.", objection: "If you always doubt, you may never act. Some say practical knowledge and confident action matter too (Aristotle valued practical wisdom)." },
      ...
    ],
  },
];
```

## Rules for every field

- **id**: lowercase, underscores, unique (e.g. `marcus_aurelius`). Question ids: `<id>-<short-slug>`.
- **years**: display text, use an en dash and BCE where needed, "c." for approximate, "born 1949" for living people.
- **born**: number for sorting, negative for BCE.
- **place**: where they mainly lived and worked, in modern terms, short: "Königsberg, Prussia (now Russia)", "Paris, France", "Athens, Greece". Max about 45 characters.
- **era**: one of "Ancient", "Medieval", "Renaissance", "Enlightenment", "1800s", "1900s", "Today" (Today = born after about 1940 or still active). Renaissance covers about 1450 to 1650, Enlightenment about 1650 to 1800, 1800s = born 1770 to 1860, 1900s = born 1860 to 1940.
- **idea**: one sentence a 10-year-old understands, max about 100 characters. Accurate.
- **fact**: one fun, true, kid-appropriate fact, max about 120 characters. No deaths by suicide, violence or illness details.
- **style**: 1 to 3 sentences on how they talk and argue in character (temperament, favourite moves, typical examples). The AI uses this to role-play.
- **voice**: one archetype key matching their gender, origin, accent and stereotypical age/image (Socrates: elderly Greek man). Keys: greek_old_m, greek_m, roman_old_m (Italian accent, elderly), chinese_old_m, indian_old_m, arab_m, persian_m, italian_m, spanish_m, french_old_m, french_m, french_f, german_old_m, german_m, german_f, austrian_m, dutch_m, danish_m, english_old_m, english_m, english_f, scottish_m, irish_m, american_old_m, american_m, american_f, russian_m, russian_f, slovenian_m, korean_m, japanese_m, polish_m, brazilian_m, swedish_m, australian_m, canadian_m. Pick by the accent they would have spoken English with (Plotinus, Egyptian-Greek: greek_m; Maimonides: arab_m or spanish_m; Wittgenstein: austrian_m; Kant: german_old_m; Hume: scottish_m; Berkeley/Burke: irish_m; Arendt: german_f; Beauvoir/Weil: french_f; Rand: russian_f; Han: korean_m; Isaiah Berlin: english_old_m).
- **look**: a cartoon caricature of what the REAL person looks like in famous portraits, busts or photos (for ancient people, use traditional busts and statues). Get the recognizable features right: hairline and hair style, beard type, glasses, typical clothes and period, skin tone. Allowed values (strings must match exactly):
  - skin: pale, fair, tan, olive, brown, dark
  - hair: bald, bald_fringe (bald top with hair at the sides), receding, short, side_part, messy, curly, afro, long, wavy_long, wig (18th-century powdered or curled wig), topknot (Chinese scholar topknot), bob, updo (hair up in a bun), pulled_back
  - hairColor: white, grey, black, brown, blond, red, auburn
  - beard: none, full, long, bushy, short, goatee, mustache, walrus (huge drooping mustache), wispy (thin long chin beard), sideburns, stubble
  - glasses: none, round, square, thick
  - hat: none, laurel, scholar (Chinese scholar cap), turban, beret, hood (monk's hood), flat_cap (Renaissance cap), skullcap, headwrap
  - outfit: toga, robe, cross_robe (East Asian crossed-collar robe), monk, ruff (1500s–1600s ruff collar), coat (1700s coat with cravat), suit, turtleneck, shirt, dress, sweater
  - outfitColor: a hex colour suitable for the clothes
  - nose: normal, big, snub, long. brows: normal, bushy, thin
  - extra: none, scroll, quill, bowtie, tie. Never pipe or cigarettes (kids' app).
  - bg: a soft pastel hex background (vary them: #cfe3ff, #ffe2c2, #e4dcff, #d6f0e4, #ffd6d6, #fff1c2, #ffe0ef, #e0f2ff, #e9e3ff, #fde2ff)
  - face: "woman" for women, omit for men.
- **questions**: 3 per philosopher (4 for the most famous), each a debate question the philosopher famously took a clear side on:
  - **level 1 (Starter)**: everyday-language question a 10-year-old can argue about from their own life (friends, fairness, rules, lying, happiness, screens, school, animals, dreams, being sure).
  - **level 2 (Thinker)**: a step more abstract, still concrete with examples (society, knowledge, free will, government, nature, fairness at scale).
  - **level 3 (Deep dive)**: the philosopher's signature advanced idea, phrased as a clear yes/no or which-one question a sharp 13-year-old could debate.
  - Aim for one per level. For very abstract thinkers, levels 2, 3, 3 is fine. Every philosopher must have at least one level 1 or 2 question.
  - **question**: max about 90 characters, ends with "?", kid words, debatable (not a fact quiz).
  - **position**: the philosopher's real answer, FIRST PERSON, 1 to 2 plain sentences. It must be a clear side they actually held (or that clearly follows from their documented ideas). The AI defends this the whole debate.
  - **argument**: their main reasoning or thought experiment, 1 to 3 plain sentences, accurate (coach-only).
  - **objection**: the best-known objection or critic, naming the thinker if there is one, 1 to 2 sentences (coach-only, used in the end reveal).
- **avoid** (optional): coach-only note of topics to steer around for this person (e.g. "Avoid his comments on women and slavery" for Aristotle; "Avoid suicide; frame the absurd as finding meaning" for Camus; "His Nazi party membership: if asked, acknowledge it plainly as a grave wrong" for Heidegger).

## Accuracy and safety

- Accuracy matters more than anything: these are real people. Only attribute views they actually held. Never invent quotes. Dates and places must be right. If unsure of a detail, use a safer, more general phrasing.
- Kid-appropriate: no questions about sex, drugs, suicide, graphic violence, or hot-button partisan politics of today (abortion, current elections, specific living politicians). Religion: questions may explore ideas (does God's existence need proof?) neutrally, never mock or push belief or unbelief.
- Leave out views now rejected as hurtful (slavery, sexism, racism, antisemitism); put a note in `avoid`.
- For living people, represent only their published, well-known positions, respectfully.
- Plain words: the AI speaks to kids, but the content can be a little richer since it's a briefing.

## Output

Write ONLY your assigned file. Run `npx tsc -p tsconfig.scripts.json --noEmit` from the repo root (/home/user/critical-thinking) and fix any errors in your file. Do not edit any other file.
