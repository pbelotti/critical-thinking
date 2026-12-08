export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function parse(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data;
}

export async function get<T>(url: string): Promise<T> {
  return parse(await fetch(url, { credentials: "same-origin" })) as Promise<T>;
}

export async function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  return parse(
    await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  ) as Promise<T>;
}

export type TurnEvent =
  | { type: "kid"; text: string; speakerKidId: number }
  | { type: "delta"; text: string }
  | { type: "audio"; seq: number; data: string }
  | { type: "paused"; text: string }
  | { type: "referee"; pull: string; points: number; move: string; label: string; comment: string; rope: number; delta: number }
  | { type: "done"; ended: boolean; stage: { id: string; label: string; index: number; count: number }; nextSpeakerId: number | null; text: string; rope: number }
  | { type: "error"; message: string };

/** POSTs and reads a newline-delimited JSON event stream. */
export async function stream(url: string, init: RequestInit, onEvent: (e: TurnEvent) => void): Promise<void> {
  const res = await fetch(url, { method: "POST", credentials: "same-origin", ...init });
  if (!res.ok || !res.body) {
    await parse(res);
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) onEvent(JSON.parse(line) as TurnEvent);
    }
  }
  const tail = buffer.trim();
  if (tail) onEvent(JSON.parse(tail) as TurnEvent);
}
