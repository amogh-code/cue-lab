import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../src/core/rng.ts';
import { STYLES } from '../src/cues/tune/styles.ts';
import { compose, renderTune } from '../src/cues/tune/tune.ts';
import { organ, pluck, struck, synth } from '../src/cues/tune/voices.ts';
import { TUNES } from '../src/design/protocol.ts';

/** Strongest frequency near `near`, by a fine Fourier scan. */
function pitchOf(x: Float32Array, rate: number, near: number): number {
  let best = 0, at = 0;
  const from = Math.round(0.05 * rate), n = Math.min(x.length - from, Math.round(0.6 * rate));
  for (let c = -60; c <= 60; c += 1) {
    const f = near * 2 ** (c / 1200); let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * f * i) / rate; re += x[from + i] * w * Math.cos(a); im += x[from + i] * w * Math.sin(a); }
    const p = re * re + im * im; if (p > best) { best = p; at = c; }
  }
  return at;
}

test('every instrument plays in tune, within 12 cents', () => {
  for (const [name, v] of Object.entries({ pluck: pluck({ ring: 2.5 }), bar: struck([[1, 1, 1]]), reed: synth({ wave: 'saw', cut: 2000 }), pipe: organ([[1, 1]]) })) {
    for (const f of [110, 220, 440, 880]) { const c = pitchOf(v(f, 0.7, 1, 32000, new Rng('p', name)), 32000, f); assert.ok(Math.abs(c) <= 12, `${name} at ${f} Hz is ${c} cents out`); }
  }
});

test('all 16 kinds of tune are clean, equally loud loops with no seam', () => {
  for (const f of TUNES) {
    const t = renderTune(f, 'test', 22050), n = t.left.length;
    let peak = 0, sum = 0, step = 0;
    for (let i = 0; i < n; i++) { assert.ok(Number.isFinite(t.left[i])); peak = Math.max(peak, Math.abs(t.left[i])); sum += t.left[i] ** 2; step = Math.max(step, Math.abs(t.left[i] - t.left[(i + n - 1) % n]) * (i ? 1 : 0)); }
    assert.ok(peak <= 1, `${f} clips`);
    assert.ok(Math.sqrt(sum / n) > 0.06 && Math.sqrt(sum / n) < 0.2, `${f} loudness ${Math.sqrt(sum / n)}`);
    assert.ok(Math.abs(t.left[0] - t.left[n - 1]) <= step, `${f} clicks at the seam`);
    assert.ok(t.seconds > 14 && t.seconds < 26, `${f} lasts ${t.seconds}`);
  }
});

test('the same seed gives the same tune and another seed gives another', () => {
  for (const f of TUNES) {
    const s = (seed: string) => JSON.stringify(compose(STYLES[f], new Rng(seed, 'score', f)));
    assert.equal(s('a'), s('a')); assert.notEqual(s('a'), s('b'));
  }
});
