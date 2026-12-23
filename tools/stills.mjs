// Renders a small picture of every place for the reels and the gallery. Run: node tools/stills.mjs
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { PLACES } from '../packages/engine/src/design/protocol.ts';
const engine = new URL('../packages/engine/src/', import.meta.url).pathname, out = new URL('../apps/web/static/places/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const js = (await build({ stdin: { contents: `import { PlaceView } from '${engine}cues/place/view.ts'; let v; window.snap = (f, t) => { const c = document.querySelector('canvas'); v ??= new PlaceView(c); v.resize(); v.show(f, 'still'); v.render(t); const d = document.createElement('canvas'); d.width = 640; d.height = 400; const g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 640, 400); return d.toDataURL('image/webp', 0.8); }`, resolveDir: engine }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
await p.setContent('<canvas style="width:1280px;height:800px"></canvas>'); await p.addScriptTag({ content: js });
for (const f of PLACES) { const u = await p.evaluate(([f]) => window.snap(f, 5), [f]); writeFileSync(`${out}${f}.webp`, Buffer.from(u.split(',')[1], 'base64')); }
await b.close();
