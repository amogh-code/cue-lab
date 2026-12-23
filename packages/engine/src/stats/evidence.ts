import { logSumExp, softplus } from './special.ts';

/**
 * Evidence from the coin flips alone.
 *
 * In every cue round, groups of words come in pairs and a fair coin decides
 * which of the two gets its cue back. If cues do nothing, the coin cannot have
 * changed what anyone recalled, so the group that did better is equally likely
 * to be the cued one. That is the only assumption below. No normal curves, no
 * equal variances, no claim that people or words are alike.
 */
export interface Pair {
  /** Words recalled from the group whose cue came back. */
  cued: number;
  /** Words recalled from its partner, whose cue did not. */
  uncued: number;
}

const GRID = 60;
const SPREAD = 1;

/**
 * Bets on the odds ratio, spread as a half-normal curve: small effects get most
 * of the stake, and a tripling of the odds still gets some.
 */
const stakes = (() => {
  const theta = Array.from({ length: GRID }, (_, i) => ((i + 0.5) * 4 * SPREAD) / GRID);
  const w = theta.map((t) => Math.exp((-t * t) / (2 * SPREAD * SPREAD)));
  const total = w.reduce((a, b) => a + b, 0);
  return { theta, logW: w.map((x) => Math.log(x / total)) };
})();

/**
 * A running bet against "this cue does nothing", as the log of the money held.
 *
 * Start with 1. Before each pair is opened, the money is split across guesses
 * about how much the cue helps; each guess is paid at fair odds. If the cue
 * does nothing, no strategy can expect to profit, and the chance of ever
 * reaching 20 is at most 1 in 20, however often anyone looks and whenever they
 * stop. So this number can be watched live without cheating.
 */
export class Bet {
  #log: Float64Array;
  readonly direction: 1 | -1;

  constructor(direction: 1 | -1 = 1) {
    this.direction = direction;
    this.#log = Float64Array.from(stakes.logW);
  }

  add(pair: Pair): this {
    const d = this.direction * (pair.cued - pair.uncued);
    if (d !== 0) {
      for (let i = 0; i < GRID; i++) this.#log[i] += Math.LN2 - softplus(-stakes.theta[i] * d);
    }
    return this;
  }

  get logValue(): number {
    return logSumExp(this.#log);
  }

  /** What 1 has become. */
  get value(): number {
    return Math.exp(this.logValue);
  }
}

export function bet(pairs: readonly Pair[], direction: 1 | -1 = 1): number {
  const b = new Bet(direction);
  for (const p of pairs) b.add(p);
  return b.value;
}

/** The bet after each pair, for drawing. Starts at 1. */
export function betPath(pairs: readonly Pair[], direction: 1 | -1 = 1): number[] {
  const b = new Bet(direction);
  return [1, ...pairs.map((p) => b.add(p).value)];
}

export interface FlipTest {
  /** Sum over pairs of cued minus uncued. */
  total: number;
  /** Chance of a total this large if the cue does nothing. */
  helps: number;
  /** Chance of a total this small. */
  hurts: number;
  /** Chance of a total this far from zero either way. */
  either: number;
}

/** The exact distribution of the total over all 2^n ways the coins could have fallen. */
export function flipTest(pairs: readonly Pair[]): FlipTest {
  const gaps = pairs.map((p) => Math.abs(p.cued - p.uncued)).filter((g) => g > 0);
  const total = pairs.reduce((s, p) => s + p.cued - p.uncued, 0);
  const span = gaps.reduce((a, b) => a + b, 0);
  let dist = new Float64Array(2 * span + 1);
  dist[span] = 1;
  let reach = 0;
  for (const g of gaps) {
    const next = new Float64Array(2 * span + 1);
    for (let i = span - reach; i <= span + reach; i++) {
      if (dist[i] === 0) continue;
      next[i + g] += dist[i] / 2;
      next[i - g] += dist[i] / 2;
    }
    dist = next;
    reach += g;
  }
  let helps = 0, hurts = 0, either = 0;
  for (let i = 0; i < dist.length; i++) {
    const t = i - span;
    if (t >= total) helps += dist[i];
    if (t <= total) hurts += dist[i];
    if (Math.abs(t) >= Math.abs(total)) either += dist[i];
  }
  return { total, helps: Math.min(1, helps), hurts: Math.min(1, hurts), either: Math.min(1, either) };
}
