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
  /** Length of the last recording in ms, for diagnostics. */
  lastDurationMs = 0;

  static supported(): boolean {
    return typeof window.MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  }

  get recording(): boolean {
    return this.rec?.state === "recording";
  }

  /**
   * Gets a fresh microphone stream for every recording. Phones (iOS especially) can silently end or mute
   * a kept-open mic after audio plays, which would record silence however long the kid talks.
   */
  private async openMic(): Promise<MediaStream> {
    this.release();
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  }

  /** Turns the mic off between turns (also clears the phone's mic indicator). */
  private release(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  async start(): Promise<void> {
    this.stream = await this.openMic();
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );
    this.rec = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    // Deliver audio in small pieces as we go, so nothing is lost if the recorder stops oddly.
    this.rec.start(250);
    this.startedAt = Date.now();
  }

  /**
   * Stops and returns the recording. Returns "short" if the tap was too quick, or "silent" if the mic
   * captured (almost) nothing even though the kid talked for a while.
   */
  stop(): Promise<Blob | "short" | "silent" | null> {
    return new Promise((resolve) => {
      const rec = this.rec;
      if (!rec || rec.state !== "recording") return resolve(null);
      const ms = Date.now() - this.startedAt;
      this.lastDurationMs = ms;
      rec.onstop = () => {
        const type = rec.mimeType || this.chunks[0]?.type || "audio/webm";
        const blob = new Blob(this.chunks, { type });
        this.release();
        if (ms < 600) return resolve("short");
        // Real speech is several KB per second; under ~1 KB after a second means the mic delivered nothing.
        if (blob.size < 1000) return resolve("silent");
        resolve(blob);
      };
      rec.stop();
    });
  }

  cancel(): void {
    if (this.rec?.state === "recording") this.rec.stop();
    this.release();
  }
}
