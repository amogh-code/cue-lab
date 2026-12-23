export function quantile(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (!n) return NaN;
  const h = (n - 1) * p, i = Math.floor(h);
  return i + 1 < n ? sorted[i] + (h - i) * (sorted[i + 1] - sorted[i]) : sorted[n - 1];
}

export interface Interval { mean: number; median: number; lo: number; hi: number; lo50: number; hi50: number }

/** Mean, median, middle 95% and middle 50%. */
export function describe(xs: ArrayLike<number>): Interval {
  const s = Float64Array.from(xs as ArrayLike<number>).sort();
  let sum = 0;
  for (const x of s) sum += x;
  return { mean: sum / s.length, median: quantile(s, 0.5), lo: quantile(s, 0.025), hi: quantile(s, 0.975), lo50: quantile(s, 0.25), hi50: quantile(s, 0.75) };
}

export const share = (xs: ArrayLike<number>, test: (x: number) => boolean): number => {
  let k = 0;
  for (let i = 0; i < xs.length; i++) if (test(xs[i])) k++;
  return k / xs.length;
};

/** Split R-hat over chains (Gelman et al.). Near 1 when chains agree. */
export function rHat(chains: readonly ArrayLike<number>[]): number {
  const halves: number[][] = [];
  for (const c of chains) {
    const h = Math.floor(c.length / 2);
    halves.push(Array.from({ length: h }, (_, i) => c[i]), Array.from({ length: h }, (_, i) => c[c.length - h + i]));
  }
  const n = halves[0].length, m = halves.length;
  const means = halves.map((h) => h.reduce((a, b) => a + b, 0) / n);
  const grand = means.reduce((a, b) => a + b, 0) / m;
  const B = (n / (m - 1)) * means.reduce((s, x) => s + (x - grand) ** 2, 0);
  const W = halves.reduce((s, h, i) => s + h.reduce((t, x) => t + (x - means[i]) ** 2, 0) / (n - 1), 0) / m;
  return W === 0 ? 1 : Math.sqrt(((n - 1) / n) + B / (n * W));
}

/** Effective sample size, summing autocorrelation in pairs until it stops being positive (Geyer). */
export function ess(chains: readonly ArrayLike<number>[]): number {
  let total = 0;
  for (const c of chains) {
    const n = c.length;
    let mean = 0;
    for (let i = 0; i < n; i++) mean += c[i];
    mean /= n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (c[i] - mean) ** 2;
    if (v === 0) { total += n; continue; }
    const rho = (k: number) => { let s = 0; for (let i = 0; i + k < n; i++) s += (c[i] - mean) * (c[i + k] - mean); return s / v; };
    let tau = 1;
    for (let k = 1; k + 1 < n; k += 2) {
      const pair = rho(k) + rho(k + 1);
      if (pair <= 0) break;
      tau += 2 * pair;
    }
    total += n / tau;
  }
  return total;
}
