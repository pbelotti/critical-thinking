// Small game-feel effects: sounds (synthesized, no files), haptics and confetti.

const MUTE_KEY = "ct-muted";
let ctx: AudioContext | null = null;

export function isMuted(): boolean {
  return localStorage.getItem(MUTE_KEY) === "1";
}

export function setMuted(m: boolean): void {
  localStorage.setItem(MUTE_KEY, m ? "1" : "0");
}

function audio(): AudioContext | null {
  if (isMuted()) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.08) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const sfx = {
  tap: () => tone(660, 0, 0.06, "triangle", 0.05),
  recStart: () => {
    tone(520, 0, 0.08, "sine");
    tone(780, 0.07, 0.1, "sine");
  },
  recStop: () => {
    tone(780, 0, 0.08, "sine");
    tone(520, 0.07, 0.1, "sine");
  },
  pullUp: (points: number) => {
    const notes = [523, 659, 784, 1047].slice(0, points + 1);
    notes.forEach((n, i) => tone(n, i * 0.07, 0.14, "triangle", 0.07));
  },
  pullDown: () => {
    tone(392, 0, 0.12, "sawtooth", 0.03);
    tone(330, 0.1, 0.16, "sawtooth", 0.03);
  },
  win: () => [523, 659, 784, 1047, 1319].forEach((n, i) => tone(n, i * 0.09, 0.25, "triangle", 0.07)),
  badge: () => [880, 1175, 1568].forEach((n, i) => tone(n, i * 0.08, 0.3, "sine", 0.06)),
};

export function buzz(ms = 12): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported (iOS) */
  }
}

export function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** A lightweight confetti burst on a full-screen canvas. */
export function confetti(colors: string[] = ["#7c5cff", "#ff8a3d", "#22c55e", "#ffd23f", "#ff4d6d", "#00b4d8"]): void {
  if (reducedMotion()) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  document.body.append(canvas);
  const c = canvas.getContext("2d")!;
  c.scale(dpr, dpr);
  const pieces = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  const frame = (now: number) => {
    const t = now - start;
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of pieces) {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.r);
      c.globalAlpha = Math.max(0, 1 - t / 2600);
      c.fillStyle = p.color;
      c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.restore();
    }
    if (t < 2600) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
