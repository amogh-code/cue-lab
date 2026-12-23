import { studentQuantile } from './special.ts';

export interface Study { effect: number; se: number }

export interface Pooled { effect: number; se: number; lo: number; hi: number; tau: number; i2: number; predictLo: number; predictHi: number }

/**
 * Random-effects pooling: between-study variance by restricted maximum
 * likelihood, interval by Hartung and Knapp, which stays honest with few studies.
 */
export function pool(studies: readonly Study[]): Pooled {
  const k = studies.length;
  if (k < 2) throw new Error('Pooling needs two or more studies');
  const y = studies.map((s) => s.effect), v = studies.map((s) => s.se * s.se);
  const fitAt = (tau2: number) => {
    const w = v.map((x) => 1 / (x + tau2));
    const W = w.reduce((a, b) => a + b, 0);
    const mu = w.reduce((s, x, i) => s + x * y[i], 0) / W;
    return { w, W, mu };
  };
  let tau2 = Math.max(0, y.reduce((s, x) => s + (x - y.reduce((a, b) => a + b, 0) / k) ** 2, 0) / (k - 1) - v.reduce((a, b) => a + b, 0) / k);
  for (let i = 0; i < 500; i++) {
    const { w, W, mu } = fitAt(tau2);
    const w2 = w.reduce((s, x) => s + x * x, 0);
    const next = Math.max(0, w.reduce((s, x, j) => s + x * x * ((y[j] - mu) ** 2 - v[j]), 0) / w2 + 1 / W);
    if (Math.abs(next - tau2) < 1e-12) { tau2 = next; break; }
    tau2 = next;
  }
  const { w, W, mu } = fitAt(tau2);
  const q = w.reduce((s, x, i) => s + x * (y[i] - mu) ** 2, 0) / (k - 1);
  const se = Math.sqrt(Math.max(q, 1e-12) / W);
  const t = studentQuantile(0.975, k - 1);
  const w0 = v.map((x) => 1 / x), W0 = w0.reduce((a, b) => a + b, 0);
  const mu0 = w0.reduce((s, x, i) => s + x * y[i], 0) / W0;
  const Q = w0.reduce((s, x, i) => s + x * (y[i] - mu0) ** 2, 0);
  const reach = studentQuantile(0.975, Math.max(1, k - 2)) * Math.sqrt(tau2 + se * se);
  return { effect: mu, se, lo: mu - t * se, hi: mu + t * se, tau: Math.sqrt(tau2), i2: Q > 0 ? Math.max(0, (Q - (k - 1)) / Q) : 0, predictLo: mu - reach, predictHi: mu + reach };
}
