// Fits the simulated mind to real recalls: Vaknin and others, 2023 (full citation in the README).
// Usage: node tools/mind/fit.ts path/to/Data_Sheet_2.CSV   (supplement of doi:10.3389/fpsyg.2023.1199039, CC BY 4.0)
import { readFileSync, writeFileSync } from 'node:fs';
import { Rng } from '../../packages/engine/src/core/rng.ts';
import { crowd, curves, FITTED, remember, type MindParams } from '../../packages/engine/src/mind/mind.ts';
import { scoreRecall } from '../../packages/engine/src/score/recall.ts';

const lists = new Map<string, { words: string[]; typed: string[]; cond: string }>();
for (const line of readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [subject, , cond, , word, recall] = line.split(','), k = `${subject}|${cond}`;
  const e = lists.get(k) ?? lists.set(k, { words: [], typed: [], cond }).get(k)!;
  if (word !== 'NA') e.words.push(word.toLowerCase());
  if (recall !== 'NA') e.typed.push(recall);
}
const real = [...lists.values()].filter((e) => e.words.length === 32).map((e) => ({ n: 32, cond: e.cond, order: [...scoreRecall(e.typed.map((text, i) => ({ text, at: i })), e.words).recalled].sort((a, b) => a[1] - b[1]).map(([w]) => e.words.indexOf(w)) }));
const target = curves(real), groups = Array.from({ length: 32 }, () => -1);
const sim = (p: MindParams, count: number, seed: string) => { const rng = new Rng(seed); return curves(Array.from({ length: count }, () => ({ n: 32, order: remember({ groups, back: [], stick: 0 }, rng, p) }))); };
const loss = (p: MindParams, count: number) => { const c = sim(p, count, 'fit'), sq = (a: number[], b: number[], w: number) => a.reduce((s, x, i) => s + w * (x - b[i]) ** 2, 0) / a.length; return sq(c.pos, target.pos, 1) + sq(c.start, target.start, 0.6) + sq(c.jump, target.jump, 1.5) + ((c.mean - target.mean) / 32) ** 2 * 3; };

const keys = Object.keys(FITTED) as (keyof MindParams)[], range: Record<keyof MindParams, [number, number]> = { drift: [0.1, 0.98], pull: [0.05, 0.98], ahead: [0, 4], focus: [0.4, 5], stop: [0.001, 0.12], tire: [0, 0.4], first: [0, 5], fade: [0.05, 2], after: [0, 0.95], uneven: [0, 1.4] };
const rng = new Rng('search'); let best: MindParams = { ...FITTED }, score = loss(best, 400);
for (let i = 0; i < 900; i++) {
  const wide = i < 250, q = { ...best };
  for (const k of keys) if (wide ? rng.bool(0.6) : rng.bool(0.4)) { const [lo, hi] = range[k]; q[k] = wide && rng.bool(0.5) ? rng.range(lo, hi) : Math.min(hi, Math.max(lo, q[k] + rng.normal() * (hi - lo) * (wide ? 0.15 : 0.05 * (1 - i / 1000) + 0.004))); }
  const l = loss(q, 400); if (l < score) { best = q; score = l; }
}
const rounded = Object.fromEntries(keys.map((k) => [k, +best[k].toPrecision(3)])) as unknown as MindParams, fresh = sim(rounded, 6000, 'check');
const r = (a: number[], b: number[]) => { const m = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length, A = m(a), B = m(b); return a.reduce((s, x, i) => s + (x - A) * (b[i] - B), 0) / Math.sqrt(a.reduce((s, x) => s + (x - A) ** 2, 0) * b.reduce((s, x) => s + (x - B) ** 2, 0)); };
const f = (x: number[]) => x.map((v) => v.toFixed(3)).join(' '), J = (x: number[]) => x.filter((_, i) => i !== 5);
console.log('lists', real.length, 'loss', score.toExponential(2), rounded);
console.log('mean  real', target.mean.toFixed(2), 'model', fresh.mean.toFixed(2));
console.log('pos   real', f(target.pos), '\n     model', f(fresh.pos), 'r', r(target.pos, fresh.pos).toFixed(3));
console.log('start real', f(target.start), '\n     model', f(fresh.start), 'r', r(target.start, fresh.start).toFixed(3));
console.log('jump  real', f(target.jump), '\n     model', f(fresh.jump), 'r', r(J(target.jump), J(fresh.jump)).toFixed(3));
void crowd;
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ source: 'Derived from the supplement of doi:10.3389/fpsyg.2023.1199039 (CC BY 4.0), rescored with this project\'s scorer', lists: real.length, real: target, model: fresh, params: rounded }, (_k, v) => (typeof v === 'number' ? +v.toFixed(4) : v), 1) + '\n');
