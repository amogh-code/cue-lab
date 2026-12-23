import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/core/rng.ts';
import { betaI, gammaP, logGamma, logistic, normalCdf, normalQuantile, studentCdf, studentQuantile } from '../src/stats/special.ts';
import { Bet, bet, betPath, flipTest, type Pair } from '../src/stats/evidence.ts';
import { nuts } from '../src/stats/nuts.ts';
import { describe, ess, rHat } from '../src/stats/summary.ts';
import { fitCues, type Cell } from '../src/stats/model.ts';
import { pool } from '../src/stats/meta.ts';

const near = (a: number, b: number, tol: number, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} got ${a}, want ${b}`);

test('special functions match reference values', () => {
  // Reference values from SciPy 1.x.
  near(logGamma(0.3), 1.0957979948180756, 1e-12);
  near(logGamma(12.5), 18.73434751193645, 1e-10);
  near(gammaP(2.5, 1.7), 0.36143007689620493, 1e-12);
  near(normalCdf(1.96), 0.9750021048517795, 1e-12);
  near(normalCdf(-3), 0.0013498980316300933, 1e-13);
  near(normalQuantile(0.975), 1.959963984540054, 1e-10);
  near(normalQuantile(0.001), -3.090232306167813, 1e-9);
  near(betaI(2.3, 4.1, 0.37), 0.5526220790863811, 1e-12);
  near(studentCdf(2.1, 7), 0.9630644018935387, 1e-12);
  near(studentQuantile(0.975, 9), 2.262157162798205, 1e-9);
});

test('the bet is fair: under no effect its average is exactly 1', () => {
  // Enumerate every way the coins can fall for fixed outcomes.
  const gaps = [[3, 1], [2, 2], [0, 4], [1, 0], [2, 1], [4, 0]];
  let sum = 0;
  for (let mask = 0; mask < 1 << gaps.length; mask++) {
    sum += bet(gaps.map(([a, b], i): Pair => (mask >> i) & 1 ? { cued: a, uncued: b } : { cued: b, uncued: a }));
  }
  near(sum / (1 << gaps.length), 1, 1e-12);
});

test('watching the bet all the time does not fool it', () => {
  // 4,000 imaginary people try a useless cue and check after every pair, 60 pairs each.
  const rng = new Rng('peek');
  let fooled = 0;
  for (let i = 0; i < 4000; i++) {
    const b = new Bet();
    for (let k = 0; k < 60; k++) {
      const p = rng.range(0.2, 0.7);
      const draw = () => { let s = 0; for (let j = 0; j < 4; j++) if (rng.bool(p)) s++; return s; };
      if (b.add({ cued: draw(), uncued: draw() }).value >= 20) { fooled++; break; }
    }
  }
  assert.ok(fooled / 4000 < 0.05, `fooled ${fooled} of 4000`);
});

test('the bet grows when the cue works and shrinks when it does nothing', () => {
  const works: Pair[] = Array.from({ length: 12 }, () => ({ cued: 3, uncued: 1 }));
  assert.ok(bet(works) > 100);
  assert.ok(bet(works, -1) < 0.3);
  const path = betPath(works);
  assert.equal(path.length, 13);
  assert.equal(path[0], 1);
  near(path.at(-1)!, bet(works), 1e-9);
});

test('the flip test equals brute-force enumeration', () => {
  const pairs: Pair[] = [{ cued: 3, uncued: 1 }, { cued: 1, uncued: 2 }, { cued: 4, uncued: 0 }, { cued: 2, uncued: 2 }, { cued: 2, uncued: 1 }];
  const d = pairs.map((p) => p.cued - p.uncued), total = d.reduce((a, b) => a + b, 0);
  let ge = 0, le = 0, two = 0;
  for (let mask = 0; mask < 32; mask++) {
    const t = d.reduce((s, x, i) => s + ((mask >> i) & 1 ? x : -x), 0);
    if (t >= total) ge++;
    if (t <= total) le++;
    if (Math.abs(t) >= Math.abs(total)) two++;
  }
  const f = flipTest(pairs);
  assert.equal(f.total, total);
  near(f.helps, ge / 32, 1e-12); near(f.hurts, le / 32, 1e-12); near(f.either, two / 32, 1e-12);
  assert.deepEqual(flipTest([]), { total: 0, helps: 1, hurts: 1, either: 1 });
});

test('the sampler recovers a correlated, badly scaled normal', () => {
  // Precision matrix of a 2-d normal with sds 1 and 10 and correlation 0.9, plus 6 independent scales.
  const r = 0.9, s1 = 1, s2 = 10, k = 1 / (1 - r * r);
  const sds = [0.01, 0.1, 1, 5, 30, 100];
  const target = (q: Float64Array, g: Float64Array) => {
    const a = q[0] / s1, b = (q[1] - 3) / s2;
    g[0] = (-k * (a - r * b)) / s1; g[1] = (-k * (b - r * a)) / s2;
    let lp = (-k * (a * a - 2 * r * a * b + b * b)) / 2;
    sds.forEach((s, i) => { g[i + 2] = -q[i + 2] / (s * s); lp -= (q[i + 2] / s) ** 2 / 2; });
    return lp;
  };
  const chains = [0, 1].map((c) => nuts(target, new Float64Array(8), new Rng('nuts', c), { warmup: 600, draws: 1500 }));
  const col = (i: number) => chains.map((c) => c.draws.map((d) => d[i]));
  near(describe(col(0).flat()).mean, 0, 0.12); near(describe(col(1).flat()).mean, 3, 1.2);
  const xs = col(0).flat(), ys = col(1).flat();
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const cov = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.length;
  near(cov / 10, 0.9, 0.12, 'covariance');
  sds.forEach((s, i) => {
    const v = col(i + 2).flat();
    near(Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length) / s, 1, 0.1, `sd ${s}`);
    assert.ok(rHat(col(i + 2)) < 1.02);
  });
  assert.ok(ess(col(0)) > 300);
  assert.equal(chains[0].divergences + chains[1].divergences, 0);
});

/** Draws a data set straight from the model. */
export function fakeCells(rng: Rng, people: number, sessions: number, truth: { base: number; study: number; spill: number; power: number; slope?: number; person: number; vary: number; round: number }): Cell[] {
  const cells: Cell[] = [];
  for (let p = 0; p < people; p++) {
    const a = rng.normal(0, truth.person), extra = rng.normal(0, truth.vary);
    for (let s = 0; s < sessions; s++) {
      const load = [2, 4, 8][(p + s) % 3];
      rng.shuffle(['cue', 'control', 'plain'] as const).forEach((kind, position) => {
        const b = rng.normal(0, truth.round), round = `${p}.${s}.${position}`;
        const add = (status: Cell['status'], of: number, eta: number) => {
          let recalled = 0;
          for (let i = 0; i < of; i++) if (rng.bool(logistic(eta))) recalled++;
          cells.push({ person: `p${p}`, round, status, load, position, recalled, of });
        };
        const plain = truth.base + a + b;
        if (kind === 'plain') add('plain', 16, plain);
        else if (kind === 'control') add('control', 16, plain + truth.study);
        else {
          add('uncued', 8, plain + truth.study + truth.spill);
          add('cued', 8, plain + truth.study + truth.spill + truth.power + extra + (truth.slope ?? 0) * Math.log2(load / 4));
        }
      });
    }
  }
  return cells;
}

test('the model recovers the effects it was given', () => {
  const cells = fakeCells(new Rng('recover'), 60, 3, { base: -0.5, study: -0.3, spill: -0.2, power: 0.9, slope: -0.25, person: 0.6, vary: 0.3, round: 0.3 });
  const fit = fitCues(cells, { warmup: 300, draws: 400, seed: 'a' });
  assert.ok(fit.powerLogOdds.lo < 0.9 && fit.powerLogOdds.hi > 0.9, JSON.stringify(fit.powerLogOdds));
  assert.ok(fit.helps > 0.999);
  assert.ok(fit.study!.hi < 3 && fit.study!.mean < 0);
  assert.equal(fit.byLoad.length, 3);
  assert.ok(fit.byLoad[0].points.mean > fit.byLoad[2].points.mean, 'fewer words per cue should help more');
  near(fit.spread.person, 0.6, 0.25, 'person spread');
  assert.ok(fit.checks.rHat < 1.05, `rHat ${fit.checks.rHat}`);
  assert.equal(fit.people.length, 60);
});

test('one person with one session gets a wide answer, not a confident one', () => {
  const cells = fakeCells(new Rng('solo'), 1, 1, { base: -0.4, study: 0, spill: 0, power: 0.5, person: 0, vary: 0, round: 0.2 });
  const fit = fitCues(cells, { seed: 'solo' });
  assert.ok(fit.power.hi - fit.power.lo > 25, `interval only ${fit.power.hi - fit.power.lo} wide`);
  assert.equal(fit.people.length, 1);
});

test('missing arms are reported as missing, not guessed', () => {
  const cells = fakeCells(new Rng('rooms'), 3, 2, { base: -0.4, study: 0, spill: 0, power: 0.5, person: 0.3, vary: 0, round: 0.2 })
    .filter((c) => c.status === 'cued' || c.status === 'uncued');
  const fit = fitCues(cells, { warmup: 200, draws: 200 });
  assert.equal(fit.study, null); assert.equal(fit.spill, null); assert.equal(fit.overall, null);
  assert.throws(() => fitCues(cells.filter((c) => c.status === 'cued')));
});

test('meta-analysis matches metafor on the BCG vaccine trials', () => {
  // The standard teaching data set, log risk ratios and variances; REML with the Knapp-Hartung adjustment.
  const yi = [-0.8893, -1.5854, -1.3481, -1.4416, -0.2175, -0.7861, -1.6209, 0.0120, -0.4694, -1.3713, -0.3394, 0.4459, -0.0173];
  const vi = [0.3256, 0.1946, 0.4154, 0.0200, 0.0512, 0.0069, 0.2230, 0.0040, 0.0564, 0.0730, 0.0124, 0.5325, 0.0714];
  const p = pool(yi.map((effect, i) => ({ effect, se: Math.sqrt(vi[i]) })));
  near(p.effect, -0.7145, 0.002); near(p.tau ** 2, 0.3132, 0.002);
  near(p.lo, -1.1082, 0.01); near(p.hi, -0.3208, 0.01);
});
