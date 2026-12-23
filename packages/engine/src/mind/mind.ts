import { Rng } from '../core/rng.ts';

/**
 * A small retrieved-context model of free recall, after Howard and Kahana (2002) and
 * Polyn, Norman and Kahana (2009). Each word is tied to a drifting sense of "when" and,
 * if there is one, to a place. Remembering a word brings back its moment, which pulls up
 * the words studied around it. The numbers below were fitted to 282 real recall lists
 * (Vaknin and others, 2023); tools/mind/fit.ts repeats the fit.
 */
export interface MindParams {
  /** How fast "when" drifts during study, 0 to 1. */
  drift: number;
  /** How strongly a remembered word brings its moment back. */
  pull: number;
  /** How much a remembered word leans towards what came next rather than before. */
  ahead: number;
  /** How sharply the best-matching word wins. */
  focus: number;
  /** Chance of drying up: at the start, and how it grows per word remembered. */
  stop: number; tire: number;
  /** Extra strength of the first words, and how fast that fades. */
  first: number; fade: number;
  /** How much of the end of the list survives the sums. */
  after: number;
  /** How uneven words are in strength. */
  uneven: number;
}

export const FITTED: MindParams = { drift: 0.916, pull: 0.98, ahead: 3.96, focus: 0.821, stop: 0.00874, tire: 0.126, first: 1.42, fade: 0.344, after: 0.603, uneven: 0.81 };

export interface MindSetup {
  /** Group (place) of each word in study order, or -1 for none. */
  groups: readonly number[];
  /** Places shown again during recall. */
  back: readonly number[];
  /**
   * How tightly words stick to their place. 0 is not at all. The words in one place share it,
   * so a crowded place helps each of its words less (Watkins and Watkins, 1975).
   */
  stick: number;
}

/** The words one simulated person remembers, in order, as indexes into the study list. */
export function remember(s: MindSetup, rng: Rng, p: MindParams = FITTED): number[] {
  const n = s.groups.length, places = Math.max(-1, ...s.groups) + 1, D = n + 2 + places, trace: Float64Array[] = [], lens: number[] = [], strength = new Float64Array(n);
  const time = new Float64Array(D); time[n] = 1;
  const keep = Math.sqrt(1 - p.drift * p.drift), stick = Array.from({ length: places }, (_, g) => (2 * s.stick) / s.groups.filter((x) => x === g).length);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < D; k++) time[k] *= keep;
    time[i] += p.drift;
    const g = s.groups[i], tie = g < 0 ? 0 : stick[g], len = 1 / Math.sqrt(1 + tie * tie), c = time.slice();
    for (let k = 0; k < D; k++) c[k] *= len;
    if (g >= 0) c[n + 2 + g] = tie * len;
    lens.push(len);
    trace.push(c);
    strength[i] = (1 + p.first * Math.exp(-p.fade * i)) * Math.exp(p.uneven * rng.normal());
  }
  const now = new Float64Array(D); for (let k = 0; k < n + 1; k++) now[k] = time[k] * p.after;
  now[n + 1] = Math.sqrt(1 - p.after * p.after);
  now[n] += 0.25;
  const out: number[] = [], done = new Uint8Array(n), a = new Float64Array(n), q = new Float64Array(D);
  for (let tries = 0; tries < n * 3; tries++) {
    if (rng.float() < Math.min(1, p.stop * Math.exp(p.tire * out.length))) break;
    q.set(now);
    if (s.back.length) { const g = s.back[Math.floor(tries / 5) % s.back.length]; q[n + 2 + g] = stick[g]; }
    let total = 0;
    for (let i = 0; i < n; i++) { let d = 0.02; const c = trace[i]; for (let k = 0; k < D; k++) d += c[k] * q[k]; a[i] = Math.pow(d * strength[i], p.focus); total += a[i]; }
    let u = rng.float() * total, w = 0; while (w < n - 1 && (u -= a[w]) > 0) w++;
    if (done[w]) continue; // it came to mind again, and was not written down again
    done[w] = 1; out.push(w);
    let size = 0; for (let k = 0; k < n + 2; k++) { now[k] = now[k] * Math.sqrt(1 - p.pull * p.pull) + (trace[w][k] / lens[w] + (k === w ? p.ahead : 0)) * p.pull; size += now[k] * now[k]; }
    size = 1 / Math.sqrt(size); for (let k = 0; k < n + 2; k++) now[k] *= size;
  }
  return out;
}

/** Share of words remembered by many simulated people: with their place back, and without. */
export function crowd(people: number, load: number, stick: number, seed: string, words = 16): { back: number; dark: number } {
  const groups = Array.from({ length: words }, (_, i) => Math.floor(i / load)), count = words / load;
  let back = 0, dark = 0; const rng = new Rng(seed, 'crowd');
  for (let i = 0; i < people; i++) {
    const cued: number[] = []; for (let g = 0; g < count; g += 2) cued.push(g + rng.int(2));
    for (const w of remember({ groups, back: rng.shuffle(cued), stick }, rng)) if (cued.includes(groups[w])) back++; else dark++;
  }
  return { back: back / (people * words / 2), dark: dark / (people * words / 2) };
}

/** Curves that describe a set of recall lists: which positions come back, where people start, and how far they jump. */
export function curves(lists: readonly { n: number; order: readonly number[] }[], bins = 16, reach = 5) {
  const pos = new Float64Array(bins), start = new Float64Array(bins), jump = new Float64Array(2 * reach + 1), could = new Float64Array(2 * reach + 1); let mean = 0;
  for (const { n, order } of lists) {
    const per = n / bins; mean += order.length / lists.length;
    for (const w of order) pos[Math.floor(w / per)] += 1 / (per * lists.length);
    if (order.length) start[Math.floor(order[0] / per)] += 1 / lists.length;
    const used = new Set<number>();
    order.forEach((w, i) => { used.add(w); const next = order[i + 1]; if (next === undefined) return; for (let d = -reach; d <= reach; d++) { const t = w + d; if (d && t >= 0 && t < n && !used.has(t)) { could[d + reach]++; if (t === next) jump[d + reach]++; } } });
  }
  return { mean, pos: [...pos], start: [...start], jump: [...jump].map((x, i) => (could[i] ? x / could[i] : 0)) };
}
