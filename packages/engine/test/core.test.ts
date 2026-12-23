import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sha256Hex } from '../src/core/sha256.ts';
import { Rng, freshId } from '../src/core/rng.ts';

test('sha256 matches the reference implementation at every padding boundary', () => {
  for (const n of [0, 1, 3, 54, 55, 56, 57, 63, 64, 65, 119, 120, 1000]) {
    const s = 'q'.repeat(n) + (n % 2 ? 'é' : '');
    assert.equal(sha256Hex(s), createHash('sha256').update(s).digest('hex'), `length ${n}`);
  }
});

test('a seed always gives the same stream, and different names give different streams', () => {
  const draw = (...k: (string | number)[]) => { const r = new Rng(...k); return Array.from({ length: 5 }, () => r.u32()); };
  assert.deepEqual(draw('seed', 'cued', 1), draw('seed', 'cued', 1));
  assert.notDeepEqual(draw('seed', 'cued', 1), draw('seed', 'cued', 2));
  // Pinned: changing the generator would silently change what every past seed means.
  assert.deepEqual(draw('cue-lab', 1), [3378858484, 2215272083, 636381950, 2370806371, 2267020995]);
});

test('int is uniform', () => {
  const r = new Rng('uniform');
  const counts = new Array(7).fill(0);
  const n = 70000;
  for (let i = 0; i < n; i++) counts[r.int(7)]++;
  const chi2 = counts.reduce((s, c) => s + (c - n / 7) ** 2 / (n / 7), 0);
  assert.ok(chi2 < 22.5, `chi-square ${chi2} on 6 df`); // p = 0.001
});

test('shuffle reaches every order equally often', () => {
  const r = new Rng('shuffle');
  const counts = new Map<string, number>();
  const n = 24000;
  for (let i = 0; i < n; i++) {
    const k = r.shuffle(['a', 'b', 'c', 'd']).join('');
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  assert.equal(counts.size, 24);
  const chi2 = [...counts.values()].reduce((s, c) => s + (c - 1000) ** 2 / 1000, 0);
  assert.ok(chi2 < 49.7, `chi-square ${chi2} on 23 df`);
});

test('normal draws have the right mean and spread', () => {
  const r = new Rng('normal');
  let s = 0, s2 = 0;
  const n = 50000;
  for (let i = 0; i < n; i++) { const x = r.normal(2, 3); s += x; s2 += x * x; }
  const m = s / n;
  assert.ok(Math.abs(m - 2) < 0.05);
  assert.ok(Math.abs(Math.sqrt(s2 / n - m * m) - 3) < 0.05);
});

test('fresh ids are unique and readable', () => {
  const ids = new Set(Array.from({ length: 1000 }, freshId));
  assert.equal(ids.size, 1000);
  for (const id of ids) assert.match(id, /^[a-km-np-z2-9]{26}$/);
});
