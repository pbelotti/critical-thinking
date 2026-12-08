import Anthropic from "@anthropic-ai/sdk";
import type { Config } from "../config.js";

export interface ChatRequest {
  system: string;
  step: string;
  messages: Anthropic.MessageParam[];
  signal?: AbortSignal;
}

export interface ChatResult {
  text: string;
  refused: boolean;
}

export interface JsonRequest {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}

export interface LlmProvider {
  readonly name: string;
  /** Streams the coach's reply; onText receives text deltas as they arrive. */
  streamReply(req: ChatRequest, onText: (delta: string) => void): Promise<ChatResult>;
  /** A small structured-output call on the utility model. */
  json<T>(req: JsonRequest): Promise<T>;
}

const REFUSAL_REPLY =
  "Hmm, let's try a different direction on that one. Can you tell me more about what you think and why?";

export class AnthropicLlm implements LlmProvider {
  readonly name = "anthropic";
  private client: Anthropic;

  constructor(private cfg: Config) {
    this.client = new Anthropic({ apiKey: cfg.anthropicApiKey, maxRetries: 2, timeout: 60_000 });
  }

  async streamReply(req: ChatRequest, onText: (delta: string) => void): Promise<ChatResult> {
    const stream = this.client.beta.messages.stream(
      {
        model: this.cfg.chatModel,
        max_tokens: 2000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: this.cfg.chatEffort },
        system: [
          { type: "text", text: req.system, cache_control: { type: "ephemeral" } },
          { type: "text", text: req.step },
        ],
        messages: req.messages as Anthropic.Beta.BetaMessageParam[],
      },
      { signal: req.signal },
    );
    stream.on("text", (delta) => onText(delta));
    const message = await stream.finalMessage();
    if (message.stop_reason === "refusal") {
      return { text: REFUSAL_REPLY, refused: true };
    }
    const text = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    return { text, refused: false };
  }

  async json<T>(req: JsonRequest): Promise<T> {
    const response = await this.client.messages.create({
      model: this.cfg.utilityModel,
      max_tokens: req.maxTokens ?? 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: req.schema } },
      system: req.system,
      messages: [{ role: "user", content: req.prompt }],
    });
    if (response.stop_reason === "refusal") {
      throw new Error("utility model declined the request");
    }
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return JSON.parse(text) as T;
  }
}

/**
 * A canned provider for tests and for running without an API key.
 * Replies are generic but follow the rules (always end with a question).
 */
export class FakeLlm implements LlmProvider {
  readonly name = "fake";
  public calls: ChatRequest[] = [];
  public jsonCalls: JsonRequest[] = [];
  public jsonResponder: (req: JsonRequest) => unknown = defaultFakeJson;

  async streamReply(req: ChatRequest, onText: (delta: string) => void): Promise<ChatResult> {
    this.calls.push(req);
    // Same rules as the real API: roles alternate, start and end with the user.
    req.messages.forEach((m, i) => {
      if (m.role !== (i % 2 === 0 ? "user" : "assistant")) throw new Error(`Fake LLM: message ${i} has role ${m.role}; roles must alternate starting with user.`);
    });
    if (req.messages.at(-1)?.role !== "user") throw new Error("Fake LLM: this model does not support assistant message prefill.");
    const isRecap = /CURRENT STEP \((Recap|Scores)\)/.test(req.step);
    const text = isRecap
      ? "Great work today. Your strongest moment was when you gave a clear reason. Next time, try adding an example. Here's something to think about: what would change your mind? Bye for now!"
      : "That's interesting. I'm a practice robot, so my answers are simple. What is your best reason for that?";
    const words = text.split(/(?<= )/);
    for (const w of words) {
      if (req.signal?.aborted) break;
      onText(w);
      await new Promise((r) => setTimeout(r, 1));
    }
    return { text, refused: false };
  }

  async json<T>(req: JsonRequest): Promise<T> {
    this.jsonCalls.push(req);
    return this.jsonResponder(req) as T;
  }
}

function defaultFakeJson(req: JsonRequest): unknown {
  const props = (req.schema as { properties?: Record<string, unknown> }).properties ?? {};
  if ("flag" in props) return { flag: "none", note: "" };
  if ("pull" in props) {
    const pullEnum = (props.pull as { enum: string[] }).enum;
    return { pull: pullEnum[0], points: 2, move: "gave_reason", comment: "Great move with a real reason!" };
  }
  if ("allowed" in props) return { allowed: true, reason: "" };
  if ("scores" in props) return { scores: [] };
  if ("summary" in props) {
    return {
      summary: "Practice session completed.",
      strengths: ["Gave reasons"],
      growth: ["Use more examples"],
      dinnerQuestion: "What would change your mind about today's topic?",
    };
  }
  return {};
}

export function createLlm(cfg: Config): LlmProvider {
  if (cfg.forceFakeProviders || !cfg.anthropicApiKey) return new FakeLlm();
  return new AnthropicLlm(cfg);
}
