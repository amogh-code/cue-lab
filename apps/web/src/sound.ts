import type { Tune } from '@engine/cues/tune/tune.ts';
import type { TuneFamily } from '@engine/design/protocol.ts';

/** Sound stays off until someone turns it on, or asks for music. */
let loud = false; const ears = new Set<(on: boolean) => void>();
export const soundOn = (): boolean => loud;
export function setSound(on: boolean): void { loud = on; if (!on) hush(); ears.forEach((f) => f(on)); }
export const onSound = (f: (on: boolean) => void): void => { ears.add(f); f(loud); };

let ctx: AudioContext | null = null, worker: Worker | null = null, next = 0;
const waiting = new Map<number, { ok: (t: Tune) => void; no: (e: Error) => void }>(), made = new Map<string, Promise<AudioBuffer>>();
const audio = (): AudioContext => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx; };

/** Composes a tune away from the page, so nothing stutters. */
export function prepareTune(family: TuneFamily, seed: string): Promise<AudioBuffer> {
  const key = `${family} ${seed}`;
  let p = made.get(key);
  if (!p) {
    p = new Promise<Tune>((ok, no) => {
      if (!worker) {
        worker = new Worker('composer.js'); worker.onmessage = (e: MessageEvent<{ id: number; tune: Tune }>) => { waiting.get(e.data.id)?.ok(e.data.tune); waiting.delete(e.data.id); };
        worker.onerror = () => { worker?.terminate(); worker = null; for (const w of waiting.values()) w.no(new Error('The composer did not load.')); waiting.clear(); };
      }
      waiting.set(++next, { ok, no }); worker.postMessage({ id: next, family, seed });
    }).then((t) => { const b = audio().createBuffer(2, t.left.length, t.rate); b.copyToChannel(t.left as Float32Array<ArrayBuffer>, 0); b.copyToChannel(t.right as Float32Array<ArrayBuffer>, 1); return b; });
    p.catch(() => made.delete(key)); made.set(key, p); if (made.size > 24) made.delete(made.keys().next().value!);
  }
  return p;
}

let playing: { source: AudioBufferSourceNode; gain: GainNode; key: string } | null = null, wanted = '';
export async function playTune(family: TuneFamily, seed: string, fade = 0.35): Promise<void> {
  const key = `${family} ${seed}`; wanted = key;
  if (playing?.key === key) return;
  audio(); const buffer = await prepareTune(family, seed);
  if (wanted !== key) return;
  hush(fade, false);
  const a = audio(), source = a.createBufferSource(), gain = a.createGain();
  source.buffer = buffer; source.loop = true; gain.gain.setValueAtTime(0, a.currentTime); gain.gain.linearRampToValueAtTime(0.9, a.currentTime + fade);
  source.connect(gain).connect(a.destination); source.start(); playing = { source, gain, key };
}
export function hush(fade = 0.35, forget = true): void {
  if (forget) wanted = '';
  if (!playing || !ctx) return;
  const { source, gain } = playing, t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + fade); source.stop(t + fade + 0.05); playing = null;
}
export const nowPlaying = (): string => playing?.key ?? '';

/** The clunk of a plastic lever. */
export function clunk(strength = 1): void {
  if (!loud) return;
  try {
    const a = audio(), t = a.currentTime, n = Math.floor(a.sampleRate * 0.09), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const s = i / a.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-s * 190) * 0.5 + Math.sin(s * 2 * Math.PI * 165) * Math.exp(-s * 60) * 0.7 + (s > 0.035 ? (Math.random() * 2 - 1) * Math.exp(-(s - 0.035) * 260) * 0.45 : 0); }
    const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = 0.35 * strength; s.connect(g).connect(a.destination); s.start(t);
  } catch { /* No sound is fine. */ }
}
