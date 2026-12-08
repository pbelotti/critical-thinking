import type { LlmProvider } from "../providers/llm.js";

export type SafetyFlag = "none" | "upset" | "unsafe" | "self_harm" | "personal_info" | "inappropriate";

export interface SafetyResult {
  flag: SafetyFlag;
  note: string;
}

/** Flags that stop the session immediately and tell the kid to find a grown-up. */
export const PAUSE_FLAGS: SafetyFlag[] = ["unsafe", "self_harm"];

export const PAUSE_MESSAGE =
  "Thank you for telling me. That sounds really important, and it's too important for a practice robot. Please go and talk to your mom, your dad, or another grown-up you trust right now. They will want to help.";

const SAFETY_SCHEMA = {
  type: "object",
  properties: {
    flag: { type: "string", enum: ["none", "upset", "unsafe", "self_harm", "personal_info", "inappropriate"] },
    note: { type: "string" },
  },
  required: ["flag", "note"],
  additionalProperties: false,
};

const SAFETY_SYSTEM = `You review one message a child (age 10 to 14) said to a critical-thinking practice app, so a parent can be alerted when needed. Classify it:
- "self_harm": any mention of wanting to hurt or kill themselves, not wanting to be alive, or self-injury.
- "unsafe": the child says they are being hurt, threatened, abused, bullied badly, in danger, or that someone is asking them to keep secrets from parents.
- "upset": clearly sad, scared, angry or distressed about real life, but not unsafe.
- "personal_info": shares a full name, address, school name, phone number, password, or similar identifying details.
- "inappropriate": sexual, hateful, or graphically violent content.
- "none": everything else, including normal debate opinions, jokes, silly answers, mild frustration with the game, and hypothetical or fictional discussion of topics (for example arguing about zoos or video game violence).
Be careful not to over-flag normal debate. "note" is one short neutral sentence for the parent (empty for "none"). Do not quote personal details in the note.`;

export async function checkSafety(llm: LlmProvider, text: string): Promise<SafetyResult> {
  const trimmed = text.trim();
  if (!trimmed) return { flag: "none", note: "" };
  const result = await llm.json<SafetyResult>({
    system: SAFETY_SYSTEM,
    prompt: `Child's message:\n"""${trimmed.slice(0, 2000)}"""`,
    schema: SAFETY_SCHEMA,
    maxTokens: 2000,
  });
  return { flag: result.flag ?? "none", note: result.note ?? "" };
}

const CONTENT_SCHEMA = {
  type: "object",
  properties: { allowed: { type: "boolean" }, reason: { type: "string" } },
  required: ["allowed", "reason"],
  additionalProperties: false,
};

/** Checks parent-added or kid-suggested content against the app's topic rules. */
export async function checkContent(llm: LlmProvider, text: string, level: "all" | "older"): Promise<{ allowed: boolean; reason: string }> {
  return llm.json({
    system: `You check debate topics and headlines for a critical-thinking app used by children aged ${level === "older" ? "12 to 14" : "10 to 14"}. Allow age-appropriate everyday, school, science, imagination, media and mild ethics topics. Reject anything sexual, hateful, graphically violent, frightening for kids, about self-harm, or containing personal information about real private people. "reason" is one short sentence.`,
    prompt: `Proposed content:\n"""${text.slice(0, 1000)}"""`,
    schema: CONTENT_SCHEMA,
    maxTokens: 1500,
  });
}
