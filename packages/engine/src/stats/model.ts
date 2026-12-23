import { Rng } from '../core/rng.ts';
import { nuts, type Target } from './nuts.ts';
import { logistic, normalQuantile, softplus } from './special.ts';
import { describe, ess, rHat, share, type Interval } from './summary.ts';

export type Status = 'cued' | 'uncued' | 'control' | 'plain';

/** Words recalled in one part of one round. */
export interface Cell {
  person: string;
  round: string;
  status: Status;
  /** Words per cue. */
  load: number;
  /** 0 for the first round of a session. */
  position: number;
  recalled: number;
  of: number;
}

/**
 * The model, on the log-odds scale of recalling a word:
 *
 *   plain    base
 *   control  base + study
 *   uncued   base + study + spill
 *   cued     base + study + spill + power + slope * log2(words per cue / 4)
 *
 * People differ in how much they recall and in how much cues help them, and
 * rounds differ too. Those differences are drawn from bells whose widths are
 * estimated along with everything else.
 */
export interface FitOptions { warmup?: number; draws?: number; chains?: number; seed?: string; onProgress?: (share: number) => void }

export interface Fit {
  /** Extra words per 100 brought back by a returning cue: cued minus uncued. */
  power: Interval;
  /** The same for 2, 4 and 8 words per cue, where that was varied. */
  byLoad: { load: number; points: Interval }[];
  /** Effect of studying with a cue at all: control minus plain. */
  study: Interval | null;
  /** What returning cues do to the words they do not belong to: uncued minus control. */
  spill: Interval | null;
  /** The whole recall with returning cues, against studying and recalling with nothing. */
  overall: Interval | null;
  /** Chance that a returning cue helps at all. */
  helps: number;
  /** Chance that it helps by at least the margin that counts as real. */
  matters: number;
  /** Chance that it does less than that margin either way. */
  negligible: number;
  people: { person: string; points: Interval; helps: number }[];
  /** Log-odds draws of the average power, for checks and drawing. */
  powerLogOdds: Interval;
  powerDraws: number[];
  spread: { person: number; power: number; round: number };
  checks: { rHat: number; ess: number; divergences: number };
}

/** Fewer than 3 extra words in 100 is treated as no real difference. */
export const MARGIN = 3;

const PRIOR = { base: 1.5, study: 0.75, spill: 0.75, power: 1, slope: 0.5, order: 0.3, person: 0.75, vary: 0.5, round: 0.5 };
const BASE_AT = -0.4;

const NODES = Array.from({ length: 21 }, (_, k) => normalQuantile((k + 0.5) / 21));
/** Average recall over people and rounds, for a given typical log-odds. */
const average = (eta: number, sd: number): number => {
  let s = 0;
  for (const z of NODES) s += logistic(eta + sd * z);
  return s / NODES.length;
};

export function fitCues(cells: readonly Cell[], options: FitOptions = {}): Fit {
  const { warmup = 400, draws = 500, chains = 2, seed = 'fit', onProgress } = options;
  if (!cells.some((c) => c.status === 'cued') || !cells.some((c) => c.status === 'uncued')) {
    throw new Error('Needs at least one round where some cues came back');
  }
  const has = (s: Status) => cells.some((c) => c.status === s);
  const people = [...new Set(cells.map((c) => c.person))];
  const rounds = [...new Set(cells.map((c) => c.round))];
  const loads = [...new Set(cells.filter((c) => c.status === 'cued').map((c) => c.load))].sort((a, b) => a - b);
  const P = people.length, R = rounds.length;

  const names: string[] = ['base', 'power'];
  if (has('plain')) names.push('study');
  if (has('control')) names.push('spill');
  if (loads.length > 1) names.push('slope');
  if (new Set(cells.map((c) => c.position)).size > 1) names.push('order');
  names.push('lnRound');
  if (P > 1) names.push('lnPerson', 'lnVary');
  const at = Object.fromEntries(names.map((n, i) => [n, i])) as Record<string, number | undefined>;
  const zPerson = names.length, zVary = zPerson + (P > 1 ? P : 0), zRound = zVary + (P > 1 ? P : 0);
  const size = zRound + R;

  const pIndex = new Map(people.map((p, i) => [p, i])), rIndex = new Map(rounds.map((r, i) => [r, i]));
  const n = cells.length;
  const y = new Float64Array(n), m = new Float64Array(n), pi = new Int32Array(n), ri = new Int32Array(n);
  const isStudy = new Uint8Array(n), isSpill = new Uint8Array(n), isCued = new Uint8Array(n), lx = new Float64Array(n), ox = new Float64Array(n);
  cells.forEach((c, k) => {
    y[k] = c.recalled; m[k] = c.of; pi[k] = pIndex.get(c.person)!; ri[k] = rIndex.get(c.round)!;
    isStudy[k] = c.status !== 'plain' ? 1 : 0;
    isSpill[k] = c.status === 'cued' || c.status === 'uncued' ? 1 : 0;
    isCued[k] = c.status === 'cued' ? 1 : 0;
    lx[k] = Math.log2(c.load / 4);
    ox[k] = c.position - 1;
  });

  const target: Target = (q, g) => {
    g.fill(0);
    let lp = 0;
    const normal = (i: number | undefined, mean: number, sd: number) => {
      if (i === undefined) return;
      const z = (q[i] - mean) / sd;
      lp -= (z * z) / 2;
      g[i] -= z / sd;
    };
    const scale = (i: number | undefined, sd: number) => {
      if (i === undefined) return 0;
      const s = Math.exp(q[i]);
      lp += q[i] - (s * s) / (2 * sd * sd);
      g[i] += 1 - (s * s) / (sd * sd);
      return s;
    };
    normal(at.base, BASE_AT, PRIOR.base);
    normal(at.power, 0, PRIOR.power);
    normal(at.study, 0, PRIOR.study);
    normal(at.spill, 0, PRIOR.spill);
    normal(at.slope, 0, PRIOR.slope);
    normal(at.order, 0, PRIOR.order);
    const sRound = scale(at.lnRound, PRIOR.round), sPerson = scale(at.lnPerson, PRIOR.person), sVary = scale(at.lnVary, PRIOR.vary);
    for (let i = zPerson; i < size; i++) { lp -= (q[i] * q[i]) / 2; g[i] -= q[i]; }

    const base = q[at.base!], power = q[at.power!];
    const study = at.study === undefined ? 0 : q[at.study];
    const spill = at.spill === undefined ? 0 : q[at.spill];
    const slope = at.slope === undefined ? 0 : q[at.slope];
    const order = at.order === undefined ? 0 : q[at.order];
    let gBase = 0, gPower = 0, gStudy = 0, gSpill = 0, gSlope = 0, gOrder = 0, gR = 0, gP = 0, gV = 0;
    for (let k = 0; k < n; k++) {
      let eta = base + order * ox[k] + sRound * q[zRound + ri[k]];
      if (P > 1) eta += sPerson * q[zPerson + pi[k]];
      if (isStudy[k]) eta += study;
      if (isSpill[k]) eta += spill;
      if (isCued[k]) { eta += power + slope * lx[k]; if (P > 1) eta += sVary * q[zVary + pi[k]]; }
      lp += y[k] * eta - m[k] * softplus(eta);
      const r = y[k] - m[k] * logistic(eta);
      gBase += r;
      gOrder += r * ox[k];
      g[zRound + ri[k]] += r * sRound; gR += r * q[zRound + ri[k]];
      if (P > 1) { g[zPerson + pi[k]] += r * sPerson; gP += r * q[zPerson + pi[k]]; }
      if (isStudy[k]) gStudy += r;
      if (isSpill[k]) gSpill += r;
      if (isCued[k]) {
        gPower += r; gSlope += r * lx[k];
        if (P > 1) { g[zVary + pi[k]] += r * sVary; gV += r * q[zVary + pi[k]]; }
      }
    }
    g[at.base!] += gBase; g[at.power!] += gPower;
    if (at.study !== undefined) g[at.study] += gStudy;
    if (at.spill !== undefined) g[at.spill] += gSpill;
    if (at.slope !== undefined) g[at.slope] += gSlope;
    if (at.order !== undefined) g[at.order] += gOrder;
    g[at.lnRound!] += gR * sRound;
    if (P > 1) { g[at.lnPerson!] += gP * sPerson; g[at.lnVary!] += gV * sVary; }
    return lp;
  };

  const runs = Array.from({ length: chains }, (_, c) => {
    const rng = new Rng(seed, 'chain', c);
    const start = Float64Array.from({ length: size }, () => rng.normal(0, 0.1));
    start[at.base!] = BASE_AT + rng.normal(0, 0.2);
    for (const s of [at.lnRound, at.lnPerson, at.lnVary]) if (s !== undefined) start[s] = Math.log(0.3) + rng.normal(0, 0.2);
    return nuts(target, start, rng, { warmup, draws, onProgress: (d, t) => onProgress?.((c + d / t) / chains) });
  });

  const all = runs.flatMap((r) => r.draws);
  const get = (q: Float64Array, name: string) => (at[name] === undefined ? 0 : q[at[name]!]);
  const sds = all.map((q) => {
    const r = Math.exp(q[at.lnRound!]), p = P > 1 ? Math.exp(q[at.lnPerson!]) : 0;
    return Math.sqrt(r * r + p * p);
  });
  const levels = all.map((q, i) => {
    const sd = sds[i], plain = get(q, 'base'), control = plain + get(q, 'study'), uncued = control + get(q, 'spill');
    const cued = (load: number) => uncued + get(q, 'power') + get(q, 'slope') * Math.log2(load / 4);
    return {
      plain: average(plain, sd), control: average(control, sd), uncued: average(uncued, sd),
      cued: loads.map((l) => average(cued(l), sd)),
    };
  });
  const meanCued = (l: (typeof levels)[number]) => l.cued.reduce((a, b) => a + b, 0) / l.cued.length;
  const power = levels.map((l) => 100 * (meanCued(l) - l.uncued));
  const powerDraws = all.map((q) => get(q, 'power'));
  const slices = (name: string) => runs.map((r) => r.draws.map((q) => q[at[name]!]));
  const tracked = names.map(slices);

  return {
    power: describe(power),
    byLoad: loads.length > 1 ? loads.map((load, j) => ({ load, points: describe(levels.map((l) => 100 * (l.cued[j] - l.uncued))) })) : [],
    study: has('plain') && has('control') ? describe(levels.map((l) => 100 * (l.control - l.plain))) : null,
    spill: has('control') ? describe(levels.map((l) => 100 * (l.uncued - l.control))) : null,
    overall: has('plain') ? describe(levels.map((l) => 100 * ((meanCued(l) + l.uncued) / 2 - l.plain))) : null,
    helps: share(power, (x) => x > 0),
    matters: share(power, (x) => x >= MARGIN),
    negligible: share(power, (x) => Math.abs(x) < MARGIN),
    people: people.map((person, i) => {
      const pts = all.map((q) => {
        const own = P > 1 ? Math.exp(q[at.lnPerson!]) * q[zPerson + i] : 0;
        const extra = P > 1 ? Math.exp(q[at.lnVary!]) * q[zVary + i] : 0;
        const base = get(q, 'base') + get(q, 'study') + get(q, 'spill') + own;
        const sd = Math.exp(q[at.lnRound!]);
        return 100 * (average(base + get(q, 'power') + extra, sd) - average(base, sd));
      });
      return { person, points: describe(pts), helps: share(pts, (x) => x > 0) };
    }),
    powerLogOdds: describe(powerDraws),
    powerDraws: power,
    spread: {
      person: P > 1 ? describe(all.map((q) => Math.exp(q[at.lnPerson!]))).median : 0,
      power: P > 1 ? describe(all.map((q) => Math.exp(q[at.lnVary!]))).median : 0,
      round: describe(all.map((q) => Math.exp(q[at.lnRound!]))).median,
    },
    checks: {
      rHat: Math.max(...tracked.map(rHat)),
      ess: Math.min(...tracked.map(ess)),
      divergences: runs.reduce((s, r) => s + r.divergences, 0),
    },
  };
}
