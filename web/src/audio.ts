// Microphone recording and sentence-by-sentence playback.

const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

export class Player {
  private el = new Audio();
  private queue: { seq: number; url: string }[] = [];
  private playing = false;
  private unlocked = false;
  onIdle: () => void = () => {};
  onStart: () => void = () => {};

  constructor() {
    this.el.addEventListener("ended", () => this.next());
    this.el.addEventListener("error", () => this.next());
  }

  /** Must be called from a tap/click so iOS allows later playback. */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.el.src = SILENT_WAV;
    this.el.play().catch(() => {});
  }

  enqueue(seq: number, base64: string): void {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
    this.queue.push({ seq, url });
    this.queue.sort((a, b) => a.seq - b.seq);
    if (!this.playing) this.next();
  }

  get busy(): boolean {
    return this.playing;
  }

  stop(): void {
    for (const q of this.queue) URL.revokeObjectURL(q.url);
    this.queue = [];
    this.el.pause();
    if (this.playing) {
      this.playing = false;
      this.onIdle();
    }
  }

  private next(): void {
    const item = this.queue.shift();
    if (!item) {
      if (this.playing) {
        this.playing = false;
        this.onIdle();
      }
      return;
    }
    if (!this.playing) {
      this.playing = true;
      this.onStart();
    }
    this.el.src = item.url;
    this.el.play().catch(() => this.next());
    setTimeout(() => URL.revokeObjectURL(item.url), 60_000);
  }
}

export class Recorder {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;

  static supported(): boolean {
    return typeof window.MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  }

  get recording(): boolean {
    return this.rec?.state === "recording";
  }

  async start(): Promise<void> {
    if (!this.stream) {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    }
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );
    this.rec = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.rec.start();
    this.startedAt = Date.now();
  }

  /** Stops and returns the recording, or null if it was too short. */
  stop(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const rec = this.rec;
      if (!rec || rec.state !== "recording") return resolve(null);
      const tooShort = Date.now() - this.startedAt < 600;
      rec.onstop = () => {
        const type = rec.mimeType || this.chunks[0]?.type || "audio/webm";
        resolve(tooShort ? null : new Blob(this.chunks, { type }));
      };
      rec.stop();
    });
  }

  cancel(): void {
    if (this.rec?.state === "recording") this.rec.stop();
  }
}
