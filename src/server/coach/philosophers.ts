import { PHILOSOPHERS_A } from "./content/philosophers-a.js";
import { PHILOSOPHERS_B } from "./content/philosophers-b.js";
import { PHILOSOPHERS_C } from "./content/philosophers-c.js";
import { PHILOSOPHERS_D } from "./content/philosophers-d.js";
import { PHILOSOPHERS_E } from "./content/philosophers-e.js";

/** Visual traits for the client's cartoon portrait generator (see web/src/portrait.ts). */
export interface PortraitLook {
  skin: "pale" | "fair" | "tan" | "olive" | "brown" | "dark";
  hair: string;
  hairColor: "white" | "grey" | "black" | "brown" | "blond" | "red" | "auburn";
  beard?: string;
  glasses?: string;
  hat?: string;
  outfit: string;
  outfitColor?: string;
  nose?: string;
  brows?: string;
  extra?: string;
  bg?: string;
  face?: "man" | "woman";
}

export type QuestionLevel = 1 | 2 | 3;

export interface PhilosopherQuestion {
  id: string;
  /** 1 = Starter (anyone), 2 = Thinker, 3 = Deep dive. */
  level: QuestionLevel;
  /** The question, in kid-friendly words. */
  question: string;
  /** The philosopher's real answer, in first person, 1 to 2 plain sentences. */
  position: string;
  /** Their main reasoning or thought experiment, plainly explained (coach-only). */
  argument: string;
  /** The best-known objection or critic (coach-only, used in the reveal). */
  objection: string;
}

export interface Philosopher {
  id: string;
  name: string;
  /** Display years, e.g. "470–399 BCE". */
  years: string;
  /** Birth year for sorting (negative = BCE). */
  born: number;
  /** Where they lived and worked, e.g. "Athens, Greece". */
  place: string;
  era: "Ancient" | "Medieval" | "Renaissance" | "Enlightenment" | "1800s" | "1900s" | "Today";
  /** One kid-friendly line about their big idea. */
  idea: string;
  /** A fun fact for the card. */
  fact: string;
  /** How they talk and argue in character (coach-only). */
  style: string;
  /** Voice archetype key from philosopher-voices.ts. */
  voice: string;
  look: PortraitLook;
  questions: PhilosopherQuestion[];
  /** Coach-only: views or topics to steer around with kids. */
  avoid?: string;
}

export const PHILOSOPHERS: Philosopher[] = [...PHILOSOPHERS_A, ...PHILOSOPHERS_B, ...PHILOSOPHERS_C, ...PHILOSOPHERS_D, ...PHILOSOPHERS_E].sort(
  (a, b) => a.born - b.born,
);

const BY_ID = new Map(PHILOSOPHERS.map((p) => [p.id, p]));

export function getPhilosopher(id: string): Philosopher | undefined {
  return BY_ID.get(id);
}

export const LEVEL_NAMES: Record<QuestionLevel, string> = { 1: "Starter", 2: "Thinker", 3: "Deep dive" };
