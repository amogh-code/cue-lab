import type { Rng } from '../core/rng.ts';

/** Log density at q, writing its gradient into g. */
export type Target = (q: Float64Array, g: Float64Array) => number;

export interface NutsOptions {
  warmup?: number;
  draws?: number;
  maxDepth?: number;
  /** Target acceptance rate. */
  accept?: number;
  onProgress?: (done: number, total: number) => void;
}

export interface Chain {
  /** draws[i] is one full parameter vector. */
  draws: Float64Array[];
  divergences: number;
  stepSize: number;
  meanDepth: number;
}

/**
 * The No-U-Turn sampler (Hoffman & Gelman 2014) with multinomial sampling
 * along the trajectory, dual-averaged step size and a diagonal metric learned
 * over widening warm-up windows, as in Stan.
 */
export function nuts(target: Target, start: Float64Array, rng: Rng, options: NutsOptions = {}): Chain {
  const { warmup = 500, draws = 500, maxDepth = 9, accept = 0.85, onProgress } = options;
  const n = start.length;
  const invMass = new Float64Array(n).fill(1);
  const q = Float64Array.from(start);
  const g = new Float64Array(n);
  let logp = target(q, g);
  if (!Number.isFinite(logp)) throw new Error('The sampler was started where the density is zero');

  const kinetic = (p: Float64Array) => {
    let k = 0;
    for (let i = 0; i < n; i++) k += p[i] * p[i] * invMass[i];
    return k / 2;
  };

  interface State { q: Float64Array; p: Float64Array; g: Float64Array; logp: number }
  const leap = (s: State, eps: number): State => {
    const p = new Float64Array(n), nq = new Float64Array(n), ng = new Float64Array(n);
    for (let i = 0; i < n; i++) { p[i] = s.p[i] + (eps / 2) * s.g[i]; nq[i] = s.q[i] + eps * invMass[i] * p[i]; }
    const lp = target(nq, ng);
    for (let i = 0; i < n; i++) p[i] += (eps / 2) * ng[i];
    return { q: nq, p, g: ng, logp: lp };
  };
  const turning = (a: State, b: State, rho: Float64Array) => {
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) { x += rho[i] * invMass[i] * a.p[i]; y += rho[i] * invMass[i] * b.p[i]; }
    return x <= 0 || y <= 0;
  };

  // A first step size: double or halve until acceptance crosses one half.
  const findStep = (): number => {
    let eps = 0.5;
    const s: State = { q, p: Float64Array.from({ length: n }, (_, i) => rng.normal() / Math.sqrt(invMass[i])), g, logp };
    const h0 = s.logp - kinetic(s.p);
    const gain = (e: number) => { const t = leap(s, e); const h = t.logp - kinetic(t.p) - h0; return Number.isFinite(h) ? h : -Infinity; };
    const up = gain(eps) > Math.log(0.5);
    for (let k = 0; k < 60; k++) {
      const next = up ? eps * 2 : eps / 2;
      if ((gain(next) > Math.log(0.5)) !== up) return up ? eps : next;
      eps = next;
    }
    return eps;
  };

  let eps = findStep();
  let mu = Math.log(10 * eps), hBar = 0, logEpsBar = 0, adapt = 0;
  const restart = () => { eps = findStep(); mu = Math.log(10 * eps); hBar = 0; logEpsBar = 0; adapt = 0; };

  // Warm-up windows: a fast start, slow windows that double in length, a fast finish.
  const initial = Math.min(75, Math.floor(warmup * 0.15)), final = Math.min(50, Math.floor(warmup * 0.1));
  const ends = new Set<number>();
  for (let at = initial, w = 25; at < warmup - final; w *= 2) {
    at = at + w + 2 * w > warmup - final ? warmup - final : at + w;
    ends.add(at);
  }
  let count = 0;
  const mean = new Float64Array(n), m2 = new Float64Array(n);

  const out: Float64Array[] = [];
  let divergences = 0, depthSum = 0;

  for (let iter = 0; iter < warmup + draws; iter++) {
    const p0 = new Float64Array(n);
    for (let i = 0; i < n; i++) p0[i] = rng.normal() / Math.sqrt(invMass[i]);
    const s0: State = { q: Float64Array.from(q), p: p0, g: Float64Array.from(g), logp };
    const h0 = logp - kinetic(p0);
    let left = s0, right = s0, sample = s0, logWeight = 0, acceptSum = 0, steps = 0, diverged = false, depth = 0;
    const rho = Float64Array.from(p0);

    interface Tree { left: State; right: State; sample: State; logWeight: number; rho: Float64Array; ok: boolean }
    const build = (from: State, d: number, dir: number): Tree => {
      if (d === 0) {
        const s = leap(from, dir * eps);
        let h = s.logp - kinetic(s.p) - h0;
        if (!Number.isFinite(h)) h = -Infinity;
        steps++;
        acceptSum += Math.min(1, Math.exp(h));
        if (h < -1000) diverged = true;
        return { left: s, right: s, sample: s, logWeight: h, rho: Float64Array.from(s.p), ok: h >= -1000 };
      }
      const a = build(from, d - 1, dir);
      if (!a.ok) return a;
      const b = build(dir > 0 ? a.right : a.left, d - 1, dir);
      const lw = logAdd(a.logWeight, b.logWeight);
      const l = dir > 0 ? a : b, r = dir > 0 ? b : a;
      const rh = new Float64Array(n);
      for (let i = 0; i < n; i++) rh[i] = a.rho[i] + b.rho[i];
      const pick = b.ok && Math.log(rng.float()) < b.logWeight - lw ? b.sample : a.sample;
      return { left: l.left, right: r.right, sample: pick, logWeight: lw, rho: rh, ok: b.ok && !turning(l.left, r.right, rh) };
    };

    for (; depth < maxDepth; depth++) {
      const dir = rng.bool() ? 1 : -1;
      const t = build(dir > 0 ? right : left, depth, dir);
      if (!t.ok) break;
      if (Math.log(rng.float()) < t.logWeight - logWeight) sample = t.sample;
      logWeight = logAdd(logWeight, t.logWeight);
      if (dir > 0) right = t.right; else left = t.left;
      for (let i = 0; i < n; i++) rho[i] += t.rho[i];
      if (turning(left, right, rho)) { depth++; break; }
    }
    q.set(sample.q); g.set(sample.g); logp = sample.logp;

    if (iter < warmup) {
      adapt++;
      const eta = 1 / (adapt + 10);
      hBar = (1 - eta) * hBar + eta * (accept - acceptSum / Math.max(1, steps));
      const logEps = mu - (Math.sqrt(adapt) / 0.05) * hBar;
      const w = adapt ** -0.75;
      logEpsBar = w * logEps + (1 - w) * logEpsBar;
      eps = Math.exp(logEps);
      if (iter >= initial && iter < warmup - final) {
        count++;
        for (let i = 0; i < n; i++) { const d = q[i] - mean[i]; mean[i] += d / count; m2[i] += d * (q[i] - mean[i]); }
      }
      if (ends.has(iter + 1) && count > 4) {
        for (let i = 0; i < n; i++) invMass[i] = (count / (count + 5)) * (m2[i] / (count - 1)) + 1e-3 * (5 / (count + 5));
        count = 0; mean.fill(0); m2.fill(0);
        restart();
      }
      if (iter === warmup - 1) eps = Math.exp(logEpsBar);
    } else {
      out.push(Float64Array.from(q));
      depthSum += depth;
      if (diverged) divergences++;
    }
    if (onProgress && (iter + 1) % 50 === 0) onProgress(iter + 1, warmup + draws);
  }
  return { draws: out, divergences, stepSize: eps, meanDepth: depthSum / Math.max(1, draws) };
}

function logAdd(a: number, b: number): number {
  const m = Math.max(a, b);
  return m === -Infinity ? m : m + Math.log1p(Math.exp(Math.min(a, b) - m));
}
