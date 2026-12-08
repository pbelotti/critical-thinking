import { CLUSTERS, QUESTION_TAGS } from "./content/question-tags.js";
import { LINKS } from "./content/philosopher-links.js";

/** Big kid-friendly topics that group the philosopher debates. */
export type TopicId = "happiness" | "right_wrong" | "fairness" | "freedom" | "truth" | "mind" | "mysteries" | "nature" | "tech";

export interface Topic {
  id: TopicId;
  name: string;
  emoji: string;
  blurb: string;
  color: string;
}

export const TOPICS: Topic[] = [
  { id: "happiness", name: "Happiness & a good life", emoji: "😊", blurb: "What makes a life go well?", color: "#f59e0b" },
  { id: "right_wrong", name: "Right & wrong", emoji: "⚖️", blurb: "Lying, promises, kindness and doing the right thing", color: "#ef4444" },
  { id: "fairness", name: "Fairness, rules & society", emoji: "🤝", blurb: "Who gets what, who's in charge, and why", color: "#3b82f6" },
  { id: "freedom", name: "Freedom & choices", emoji: "🗽", blurb: "Are you free? Who decides how you live?", color: "#8b5cf6" },
  { id: "truth", name: "Truth & knowing", emoji: "🧠", blurb: "Can you be sure of anything?", color: "#0ea5e9" },
  { id: "mind", name: "Mind & who am I", emoji: "🪞", blurb: "Self, feelings, memory and what makes you you", color: "#ec4899" },
  { id: "mysteries", name: "Big mysteries", emoji: "🌌", blurb: "Meaning, God, the universe and why there's something at all", color: "#4338ca" },
  { id: "nature", name: "Nature, animals & science", emoji: "🌿", blurb: "Animals, the planet and how science works", color: "#16a34a" },
  { id: "tech", name: "Tech, media & the future", emoji: "🤖", blurb: "Screens, AI, news and the world to come", color: "#14b8a6" },
];

export const TOPIC_IDS = TOPICS.map((t) => t.id);

/** Coach-free, card-ready tags for each philosopher question, keyed by question id. */
export interface QuestionTag {
  topic: TopicId;
  /** The philosopher's side in 1 to 3 words, shown as "Kant says: NEVER". */
  stance: string;
  /** Set when several philosophers debate the same issue; see CLUSTERS. */
  cluster?: string;
}

/** One issue that several philosophers answer differently. */
export interface Cluster {
  id: string;
  topic: TopicId;
  /** The shared question in kid words. */
  question: string;
}

/** A documented connection between two philosophers, for the timeline. */
export interface PhilosopherLink {
  from: string;
  to: string;
  /** taught: teacher to student; inspired: built on their ideas; argued: disagreed with them. */
  kind: "taught" | "inspired" | "argued";
  /** Short kid-friendly note, e.g. "Plato's student for 20 years". */
  note: string;
}

export { CLUSTERS, LINKS, QUESTION_TAGS };
