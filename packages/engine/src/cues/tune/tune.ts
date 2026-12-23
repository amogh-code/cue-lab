import { Rng } from '../../core/rng.ts';
import type { TuneFamily } from '../../design/protocol.ts';
import { STYLES, type Style } from './styles.ts';
import { echo, reverb, Tape } from './voices.ts';

export interface Tune { left: Float32Array; right: Float32Array; rate: number; seconds: number }
export interface Note { at: number; beats: number; pitch: number; loud: number }
export interface Score { bpm: number; beats: number; lead: Note[]; chords: Note[][]; bass: Note[]; drums: { at: number; kind: 'kick' | 'snare' | 'hat' | 'perc'; loud: number }[] }

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const degree = (scale: readonly number[], root: number, d: number) => root + scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);

/** Writes the notes. Every tune is built from one short motif, so that it is easy to tell apart and to recognise again. */
export function compose(s: Style, rng: Rng): Score {
  const root = s.root + rng.int(7) - 3, bpm = s.bpm * rng.range(0.94, 1.06), beats = s.bars * s.meter, prog = rng.pick(s.chords), swing = s.swing ?? 0;
  const late = (t: number) => { const f = (t * 2) % 1, e = Math.floor(t * 2); return e % 2 === 1 && f < 0.01 ? t + swing * 0.5 : t; };
  // The motif: a rhythm and a shape, one or two bars long.
  const rhythm = rng.pick(s.rhythms), len = rhythm.reduce((a, b) => a + Math.abs(b), 0);
  let d = rng.pick([0, 2, 4]) + (s.high ?? 0); const shape = rhythm.map((_, i) => { if (i) d += rng.pick(s.leaps ?? [-2, -1, -1, 1, 1, 2, 3]); d = Math.max(-2, Math.min(s.scale.length + 4, d)); return d; });
  const lead: Note[] = [];
  for (let t = 0, rep = 0; t < beats - 0.01; t += len, rep++) {
    const kind = [0, 0, 1, 2][rep % 4], chord = prog[Math.floor(t / s.meter) % prog.length], lift = kind === 1 ? rng.pick([2, 3, -2]) : 0;
    let u = t;
    rhythm.forEach((r, i) => {
      const dur = Math.abs(r), last = i === rhythm.length - 1, snap = kind === 2 && last ? -shape[i] + (s.high ?? 0) : 0;
      if (r > 0 && u < beats - 0.01) lead.push({ at: late(u), beats: dur * (s.legato ?? 0.9), pitch: degree(s.scale, root + 12, shape[i] + lift + snap + (i === 0 || last ? 0 : 0) + (s.follow === false ? 0 : (chord % 7) > 3 ? chord - 7 : chord) * (s.follow === false ? 0 : 1)), loud: 0.75 + 0.25 * (u % s.meter === 0 ? 1 : 0) + rng.range(-0.08, 0.08) });
      u += dur;
    });
  }
  const chords: Note[][] = [], bass: Note[] = [], drums: Score['drums'] = [];
  for (let bar = 0; bar < s.bars; bar++) {
    const c = prog[bar % prog.length], t0 = bar * s.meter, tones = (s.stack ?? [0, 2, 4]).map((k) => degree(s.scale, root, c + k));
    for (const [at, dur, which] of s.comp) { if (at >= s.meter) continue; const pick = which === undefined ? tones : [tones[which % tones.length] + 12 * Math.floor(which / tones.length)]; chords.push(pick.map((pitch) => ({ at: late(t0 + at), beats: dur, pitch, loud: 0.8 + rng.range(-0.1, 0.1) }))); }
    for (const [at, dur, k] of s.bass) if (at < s.meter) bass.push({ at: late(t0 + at), beats: dur, pitch: degree(s.scale, root - 12, c + k), loud: 0.9 });
    for (const kind of ['kick', 'snare', 'hat', 'perc'] as const) for (const at of s.drums?.[kind] ?? []) if (at < s.meter) drums.push({ at: late(t0 + at), kind, loud: (at % 1 === 0 ? 1 : 0.7) + rng.range(-0.1, 0.1) });
  }
  return { bpm, beats, lead, chords, bass, drums };
}

/** Composes a tune and turns it into sound: a loop with no seam, always at the same loudness. */
export function renderTune(family: TuneFamily, seed: string, rate = 32000): Tune {
  const s = STYLES[family], rng = new Rng(seed, 'tune', family), score = compose(s, new Rng(seed, 'score', family));
  const spb = 60 / score.bpm, seconds = score.beats * spb, tape = new Tape(seconds, rate), dry = new Tape(seconds, rate);
  for (const n of score.lead) { tape.add(n.at * spb, s.voices.lead(hz(n.pitch), n.beats * spb, n.loud, rate, rng), s.mix[0], rng.range(-0.25, 0.25)); if (s.double) tape.add(n.at * spb, s.voices.lead(hz(n.pitch + s.double), n.beats * spb, n.loud * 0.5, rate, rng), s.mix[0], 0.4); }
  for (const c of score.chords) c.forEach((n, i) => tape.add(n.at * spb + i * (s.strum ?? 0), s.voices.chord(hz(n.pitch), n.beats * spb, n.loud, rate, rng), s.mix[1] / Math.sqrt(c.length), c.length > 1 ? (i / (c.length - 1) - 0.5) * 1.1 : rng.range(-0.5, 0.5)));
  for (const n of score.bass) dry.add(n.at * spb, s.voices.bass(hz(n.pitch), n.beats * spb, n.loud, rate, rng), s.mix[2]);
  for (const n of score.drums) { const v = s.voices[n.kind]; if (v) dry.add(n.at * spb, v(0, 0, n.loud, rate, rng), s.mix[3] * (n.kind === 'kick' ? 1 : n.kind === 'snare' ? 0.6 : 0.3), n.kind === 'hat' ? 0.35 : n.kind === 'perc' ? -0.35 : 0); }
  if (s.echo) echo(tape, s.echo[0] * spb, s.echo[1], s.echo[2]);
  for (let i = 0; i < tape.left.length; i++) { tape.left[i] += dry.left[i]; tape.right[i] += dry.right[i]; }
  reverb(tape, s.room[0], s.room[1], s.room[2]);
  if (s.crackle) { for (let i = 0; i < seconds * 26; i++) { const j = rng.int(tape.left.length), g = rng.range(0.002, 0.012) * s.crackle; for (let q = 0; q < 14; q++) { const x = rng.range(-1, 1) * g * (1 - q / 14); tape.left[(j + q) % tape.left.length] += x; tape.right[(j + q) % tape.left.length] += x; } } }
  level(tape);
  return { left: tape.left, right: tape.right, rate, seconds };
}

/** Sets every tune to the same loudness (mean square after a rough ear-weighting filter) and rounds off peaks. */
function level(t: Tape): void {
  let sum = 0;
  for (const ch of [t.left, t.right]) { let lp = 0; for (let i = 0; i < ch.length; i++) { lp += (ch[i] - lp) * 0.022; const y = ch[i] - lp * 0.75; sum += y * y; } }
  const g = 0.105 / Math.sqrt(sum / (2 * t.left.length) + 1e-12);
  for (const ch of [t.left, t.right]) for (let i = 0; i < ch.length; i++) { const x = ch[i] * g; ch[i] = Math.abs(x) < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((Math.abs(x) - 0.6) / 0.38)); }
}
