import type { Rng } from '../../core/rng.ts';

/** A stereo buffer that wraps: a note's tail that runs past the end lands at the start, so the loop has no seam. */
export class Tape {
  readonly left: Float32Array;
  readonly right: Float32Array;
  readonly rate: number;
  constructor(seconds: number, rate: number) {
    const n = Math.round(seconds * rate);
    this.left = new Float32Array(n); this.right = new Float32Array(n); this.rate = rate;
  }
  add(at: number, sound: Float32Array, gain: number, pan = 0): void {
    const n = this.left.length, l = gain * Math.cos(((pan + 1) * Math.PI) / 4), r = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    let j = ((Math.round(at * this.rate) % n) + n) % n;
    for (let i = 0; i < sound.length; i++) { this.left[j] += sound[i] * l; this.right[j] += sound[i] * r; if (++j === n) j = 0; }
  }
}

/** Plays one note: frequency in Hz, how long it is held in seconds, loudness 0 to 1. */
export type Voice = (hz: number, hold: number, loud: number, rate: number, rng: Rng) => Float32Array;
const TAU = Math.PI * 2;
const soft = (x: number) => Math.tanh(x);

/** Plucked string (Karplus and Strong, 1983) with fractional tuning. */
export const pluck = (o: { bright?: number; ring?: number; buzz?: number } = {}): Voice => (hz, hold, loud, rate, rng) => {
  const { bright = 0.5, ring = 2.4, buzz = 0 } = o, n = Math.round(Math.min(5, hold + ring) * rate), out = new Float32Array(n);
  const period = rate / hz - 0.5, size = Math.floor(period), frac = period - size, line = new Float32Array(size + 1);
  let lp = 0; for (let i = 0; i <= size; i++) { lp += (rng.range(-1, 1) - lp) * (0.15 + bright * 0.8 * (0.5 + loud * 0.5)); line[i] = lp; }
  const loss = Math.pow(0.001, 1 / (hz * ring));
  let p = 0, prev = 0, dc = 0;
  for (let i = 0; i < n; i++) {
    const a = line[(p + 1) % (size + 1)], b = line[p], x = a + (b - a) * frac, y = (x + prev) * 0.5 * loss; prev = x;
    line[p] = buzz ? y + Math.max(0, y - 0.06) * -buzz : y;
    p = (p + 1) % (size + 1); dc += (x - dc) * 0.002; out[i] = (x - dc) * loud * Math.min(1, i / 30) * Math.min(1, (n - i) / 900);
  }
  return out;
};

/** Struck bar, bell or plate: a few decaying partials. */
export const struck = (partials: readonly (readonly [ratio: number, gain: number, seconds: number])[], o: { click?: number; beat?: number } = {}): Voice => (hz, _hold, loud, rate, rng) => {
  const { click = 0.1, beat = 0 } = o, longest = Math.max(...partials.map((p) => p[2])), n = Math.round(longest * 1.15 * rate), out = new Float32Array(n);
  for (const [ratio, gain, sec] of partials) for (const d of beat ? [-beat / 2, beat / 2] : [0]) {
    const f = hz * ratio + d; if (f > rate * 0.45) continue;
    const w = (TAU * f) / rate, k = Math.exp(-6.9 / (sec * rate)), c = 2 * k * Math.cos(w), g = gain * loud * (beat ? 0.5 : 1); // damped resonator
    let y1 = 0, y2 = -g * k * Math.sin(w) / (k * k); const len = Math.min(n, Math.round(sec * 1.15 * rate));
    for (let i = 0; i < len; i++) { const y = c * y1 - k * k * y2; y2 = y1; y1 = y; out[i] += y * Math.min(1, i / 20); }
  }
  for (let i = 0; i < 0.012 * rate; i++) out[i] += rng.range(-1, 1) * click * loud * (1 - i / (0.012 * rate));
  for (let i = 0; i < 400 && i < n; i++) out[n - 1 - i] *= i / 400;
  return out;
};

/** Oscillators through a low-pass filter that opens and closes. */
export const synth = (o: { wave: 'saw' | 'square' | 'tri' | 'sine'; voices?: number; detune?: number; cut: number; open?: number; closeIn?: number; res?: number; attack?: number; release?: number; sustain?: number; decay?: number; vibrato?: number; drive?: number; breath?: number; glide?: number }): Voice => (hz, hold, loud, rate, rng) => {
  const { wave, voices = 1, detune = 0, cut, open = 0, closeIn = 0.3, res = 0.2, attack = 0.005, release = 0.12, sustain = 0.7, decay = 0.3, vibrato = 0, drive = 1, breath = 0, glide = 0 } = o;
  const n = Math.round((hold + release * 3) * rate), out = new Float32Array(n), ph = Array.from({ length: voices }, () => rng.float()), rate2 = Array.from({ length: voices }, (_, i) => 2 ** (((voices > 1 ? i / (voices - 1) - 0.5 : 0) * detune) / 1200));
  let lo = 0, band = 0, env = 0; const holdN = hold * rate, aN = attack * rate;
  for (let i = 0; i < n; i++) {
    const t = i / rate, f = hz * (1 + vibrato * 0.006 * Math.sin(TAU * 5.3 * t) * Math.min(1, t * 2.5)) * (1 - glide * Math.exp(-t * 28));
    let x = 0;
    for (let v = 0; v < voices; v++) {
      const dt = (f * rate2[v]) / rate; let p = ph[v]; p += dt; if (p >= 1) p -= 1; ph[v] = p;
      const blep = (q: number) => (q < dt ? 2 * (q / dt) - (q / dt) ** 2 - 1 : q > 1 - dt ? ((q - 1) / dt) ** 2 + 2 * ((q - 1) / dt) + 1 : 0);
      x += wave === 'sine' ? Math.sin(TAU * p) : wave === 'tri' ? 4 * Math.abs(p - 0.5) - 1 : wave === 'saw' ? 2 * p - 1 - blep(p) : (p < 0.5 ? 1 : -1) + blep(p) - blep((p + 0.5) % 1);
    }
    x /= Math.sqrt(voices); if (breath) x += rng.range(-1, 1) * breath * (0.4 + Math.exp(-t * 14));
    if (i < aN) env = i / aN; else if (i < holdN) env = sustain + (1 - sustain) * Math.exp(-(i - aN) / (decay * rate)); else env *= Math.exp(-1 / (release * rate) * 2);
    const fc = Math.min(rate * 0.14, (cut + open * Math.exp(-t / closeIn) * (0.4 + loud * 0.6)) * (1 + hz / 900)), g = 2 * Math.sin((Math.PI * fc) / rate), hi = x - lo - (1 - res) * 1.4 * band; band += g * hi; lo += g * band;
    out[i] = (drive > 1 ? soft(lo * drive) / Math.sqrt(drive) : lo) * env * loud * Math.min(1, (n - i) / 300);
  }
  return out;
};

/** Pipe or tonewheel organ: a fixed stack of sine waves. */
export const organ = (stops: readonly (readonly [number, number])[], chiff = 0.1, trem = 0): Voice => (hz, hold, loud, rate, rng) => {
  const n = Math.round((hold + 0.12) * rate), out = new Float32Array(n);
  for (const [r, g] of stops) { const w = (TAU * hz * r * (1 + rng.normal() * 0.0004)) / rate, p = rng.float() * TAU; if (hz * r < rate * 0.45) for (let i = 0; i < n; i++) out[i] += Math.sin(w * i + p) * g; }
  let lp = 0; for (let i = 0; i < n; i++) { const t = i / rate; lp += (rng.range(-1, 1) - lp) * 0.3; out[i] = (out[i] * (1 + trem * Math.sin(TAU * 6.2 * t)) + lp * chiff * Math.exp(-t * 22)) * loud * Math.min(1, t / 0.02) * Math.min(1, (n - i) / (0.1 * rate)); }
  return out;
};

export const kick = (deep = 1): Voice => (_hz, _h, loud, rate) => { const n = Math.round(0.42 * rate), o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / rate; p += (46 / deep + 120 * Math.exp(-t * 34)) / rate; o[i] = soft(Math.sin(TAU * p) * 1.6) * Math.exp(-t * 8.5) * loud * Math.min(1, (n - i) / 400); } return o; };
export const noiseHit = (o: { sec: number; low: number; tone?: number; toneHz?: number }): Voice => (_hz, _h, loud, rate, rng) => { const n = Math.round(o.sec * 1.2 * rate), out = new Float32Array(n), a = 1 - Math.exp((-TAU * o.low) / rate); let lp = 0; for (let i = 0; i < n; i++) { const t = i / rate, x = rng.range(-1, 1); lp += (x - lp) * a; out[i] = ((x - lp) * Math.exp((-t * 6) / o.sec) + (o.tone ?? 0) * Math.sin(TAU * (o.toneHz ?? 180) * t) * Math.exp(-t * 26)) * loud * Math.min(1, (n - i) / 200); } return out; };

/** A small room or a big hall, run over the loop twice so its tail wraps too. */
export function reverb(tape: Tape, wet: number, size: number, damp: number): void {
  if (!wet) return;
  const { left, right, rate } = tape, n = left.length, s = rate / 44100;
  const run = (src: Float32Array, off: number) => {
    const combs = [1116, 1188, 1277, 1356, 1491, 1617].map((d) => ({ b: new Float32Array(Math.round((d + off) * s * (0.8 + size * 0.7))), i: 0, f: 0 })), alls = [556, 441, 341].map((d) => ({ b: new Float32Array(Math.round((d + off) * s)), i: 0 })), fb = 0.7 + size * 0.27, out = new Float32Array(n);
    for (let pass = 0; pass < 2; pass++) for (let q = 0; q < n; q++) {
      let y = 0; const x = src[q] * 0.03;
      for (const c of combs) { const o = c.b[c.i]; c.f = o * (1 - damp) + c.f * damp; c.b[c.i] = x + c.f * fb; if (++c.i === c.b.length) c.i = 0; y += o; }
      for (const a of alls) { const o = a.b[a.i]; a.b[a.i] = y + o * 0.5; y = o - y; if (++a.i === a.b.length) a.i = 0; }
      if (pass) out[q] = y;
    }
    return out;
  };
  const mono = new Float32Array(n); for (let i = 0; i < n; i++) mono[i] = left[i] + right[i];
  const a = run(mono, 0), b = run(mono, 23);
  for (let i = 0; i < n; i++) { left[i] += a[i] * wet * 3; right[i] += b[i] * wet * 3; }
}

/** Echoes that bounce between the two sides. */
export function echo(tape: Tape, seconds: number, feedback: number, wet: number): void {
  const { left, right, rate } = tape, n = left.length, d = Math.round(seconds * rate) % n;
  if (!wet || !d) return;
  const l = left.slice(), r = right.slice(); let g = wet;
  for (let k = 1; g > 0.01 && k < 14; k++, g *= feedback) { const L = k % 2 ? r : l, R = k % 2 ? l : r; for (let i = 0, j = (k * d) % n; i < n; i++) { left[j] += L[i] * g; right[j] += R[i] * g; if (++j === n) j = 0; } }
}
