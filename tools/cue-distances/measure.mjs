// Measures how different the cues look and sound, and writes packages/engine/src/design/distances.json.
// Places: rendered at 96 x 60 in a headless browser; colour histogram plus coarse layout in OKLab.
// Tunes: average spectrum, its spread over time, and how often notes start.
// Run: node tools/cue-distances/measure.mjs (needs Playwright and Chrome)
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { renderTune } from '../../packages/engine/src/cues/tune/tune.ts';
import { PLACES, TUNES } from '../../packages/engine/src/design/protocol.ts';

const engine = new URL('../../packages/engine/src/', import.meta.url).pathname, SEEDS = ['a', 'b', 'c'];
const spread = (vectors) => { // z-score every feature, then distances scaled so the median is 50
  const n = vectors.length, d = vectors[0].length, z = vectors.map(() => []);
  for (let k = 0; k < d; k++) { const v = vectors.map((x) => x[k]), m = v.reduce((a, b) => a + b) / n, s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / n) + 1e-6; v.forEach((x, i) => z[i].push((x - m) / s)); }
  return z;
};
const matrix = (vectors, families) => {
  const z = spread(vectors), mean = families.map((_, f) => z[0].map((_, k) => SEEDS.reduce((a, _, s) => a + z[f * SEEDS.length + s][k], 0) / SEEDS.length));
  const D = mean.map((a) => mean.map((b) => Math.sqrt(a.reduce((q, x, k) => q + (x - b[k]) ** 2, 0)))), flat = D.flatMap((r, i) => r.slice(i + 1)).sort((a, b) => a - b), med = flat[flat.length >> 1];
  return D.map((r) => r.map((x) => Math.min(100, Math.round((x / med) * 50))));
};

const music = [];
for (const f of TUNES) for (const seed of SEEDS) {
  const t = renderTune(f, seed, 16000), x = t.left.map((v, i) => v + t.right[i]), hop = 1024, bands = 14, frames = [];
  for (let at = 0; at + hop <= x.length; at += hop) frames.push(Array.from({ length: bands }, (_, b) => { const hz = 70 * 2 ** (b * 0.5); let re = 0, im = 0; for (let i = 0; i < hop; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / hop), a = (2 * Math.PI * hz * i) / 16000; re += x[at + i] * w * Math.cos(a); im += x[at + i] * w * Math.sin(a); } return Math.log10(1e-3 + Math.sqrt(re * re + im * im)); }));
  const mean = Array.from({ length: bands }, (_, b) => frames.reduce((a, r) => a + r[b], 0) / frames.length), sd = mean.map((m, b) => Math.sqrt(frames.reduce((a, r) => a + (r[b] - m) ** 2, 0) / frames.length));
  const flux = frames.slice(1).map((r, i) => r.reduce((a, v, b) => a + Math.max(0, v - frames[i][b]), 0)), fm = flux.reduce((a, b) => a + b, 0) / flux.length;
  music.push([...mean, ...sd, fm * 3, (flux.filter((v, i) => v > fm * 1.6 && v >= (flux[i - 1] ?? 0) && v > (flux[i + 1] ?? 0)).length / t.seconds) * 3]);
}

const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const js = (await build({ stdin: { contents: `import { PlaceView } from '${engine}cues/place/view.ts'; let v; window.look = (f, seed) => { const c = document.querySelector('canvas'); v ??= new PlaceView(c); v.resize(); v.show(f, seed); v.render(4); const d = document.createElement('canvas'); d.width = 96; d.height = 60; const g = d.getContext('2d'); g.drawImage(c, 0, 0, 96, 60); return [...g.getImageData(0, 0, 96, 60).data]; }`, resolveDir: engine }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setContent('<canvas style="width:384px;height:240px"></canvas>'); await page.addScriptTag({ content: js });
const lab = (r, g, b) => { const f = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), R = f(r), G = f(g), B = f(b), l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0815 * B), m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B), s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const place = [];
for (const f of PLACES) for (const seed of SEEDS) {
  const px = await page.evaluate(([f, s]) => window.look(f, s), [f, seed]), cell = new Float64Array(4 * 3 * 3), hue = new Float64Array(12);
  for (let i = 0; i < 96 * 60; i++) { const x = i % 96, y = (i / 96) | 0, [L, a, b] = lab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), c = ((y / 20) | 0) * 4 + ((x / 24) | 0); cell[c * 3] += L / 480; cell[c * 3 + 1] += a / 160; cell[c * 3 + 2] += b / 160; hue[(((Math.atan2(b, a) / Math.PI + 1) * 6) | 0) % 12] += Math.hypot(a, b) / 200; }
  place.push([...cell, ...hue]);
}
await browser.close();
const json = (m) => `[\n${m.map((r) => `    [${r.join(',')}]`).join(',\n')}\n  ]`;
const M = matrix(music, TUNES), P = matrix(place, PLACES);
writeFileSync(new URL('../../packages/engine/src/design/distances.json', import.meta.url), `{\n  "music": ${json(M)},\n  "place": ${json(P)}\n}\n`);
for (const [n, D] of [[TUNES, M], [PLACES, P]]) { const pairs = n.flatMap((a, i) => n.slice(i + 1).map((b, j) => [D[i][i + 1 + j], a, b])).sort((a, b) => a[0] - b[0]); console.log('closest', pairs.slice(0, 5).map((p) => p.join(' ')).join('; '), '| furthest', pairs.at(-1).join(' ')); }
