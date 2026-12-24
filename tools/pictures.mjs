// Plays the real thing at laptop and phone size and keeps the pictures the other pages show.
// Run after `npm run build`: node tools/pictures.mjs [quick|test|bare]. The seven-minute test is played at its real speed, by this script, not by a person.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`), only = process.argv[2];
const dist = new URL('../apps/web/dist', import.meta.url).pathname, out = new URL('../apps/web/static/shots/', import.meta.url).pathname, engine = new URL('../packages/engine/src/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2' };
const port = 4700 + Math.floor(Math.random() * 90), server = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; if (!existsSync(dist + p)) return void r.writeHead(404).end(); r.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'text/plain' }).end(readFileSync(dist + p)); }).listen(port);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const press = await browser.newPage(), keep = async (name, png, wide) => { const url = await press.evaluate(async ([b, w]) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = Math.round((i.height * w) / i.width); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.8); }, [png.toString('base64'), wide]); writeFileSync(`${out}${name}.webp`, Buffer.from(url.split(',')[1], 'base64')); console.log(name); };
const SIZES = [['', { viewport: { width: 1280, height: 800 } }, 1120], ['-p', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, 620]];

const play = async ([tail, size, wide], what) => {
  const page = await (await browser.newContext(size)).newPage(); await page.route('https://amogh-code.github.io/**', (r) => r.abort()); await page.route('**/data/results.json', (r) => r.fulfill({ json: JSON.parse(readFileSync(new URL('../data/results.json', import.meta.url))) }));
  await page.goto(`http://localhost:${port}/play.html`); await page.waitForSelector('.lever'); await page.waitForTimeout(1500); const snap = async (name) => keep(name + tail, await page.screenshot(), wide);
  await page.addStyleTag({ content: '.horn { display: none } :focus-visible { outline: none; box-shadow: none }' });
  if (what === 'quick') {
    for (let i = 0; i < 4; i++) { await page.click('.lever'); await page.waitForTimeout(1400); } await snap('game');
    const at = async (sel) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start', behavior: 'instant' }), sel); await page.waitForTimeout(900); };
    await at('#mind'); await page.waitForTimeout(2200); await page.focus('.mindmap'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1300); await snap('mind');
    await at('#studies'); for (let i = 0; i < 6; i++) await page.press('.guess', 'ArrowUp'); await page.evaluate(() => document.querySelector('.study .btn.main').click()); await page.waitForTimeout(1500); await at('#studies .study'); await snap('studies');
    await at('#places .shots'); await page.waitForTimeout(900); await snap('places'); await at('#tunes'); await page.evaluate(() => document.querySelectorAll('.tune')[5].setAttribute('aria-pressed', 'true')); await page.waitForTimeout(500); await snap('tunes');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.goto('about:blank'); await page.goto(`http://localhost:${port}/play.html#test`); await page.waitForSelector('.tiles'); await page.addStyleTag({ content: '.horn { display: none } :focus-visible { outline: none; box-shadow: none }' }); await page.waitForTimeout(900); await snap('choose');
  } else {
    await page.goto('about:blank'); await page.goto(`http://localhost:${port}/play.html#test`); await page.waitForSelector('.tiles'); await page.addStyleTag({ content: '.horn { display: none } :focus-visible { outline: none !important; box-shadow: none !important }' });
    await page.click('.tile.place'); await page.click('.test .main'); let words = [], seen = 0, round = 0; const done = new Set();
    for (const end = Date.now() + 560000; Date.now() < end;) {
      const s = await page.evaluate(() => ({ plate: document.querySelector('.test .plate')?.textContent, sum: document.querySelector('.test .sum b')?.textContent, field: !!document.querySelector('.test .field'), back: !document.querySelector('.stage.blank'), next: document.querySelector('.test .pick .main')?.textContent, wrote: /write any/.test(document.querySelector('.test h2')?.textContent ?? ''), end: !!document.querySelector('.result') }));
      if (s.end) break;
      if (s.plate && !words.includes(s.plate)) { words.push(s.plate); if (++seen === 4 && s.back) { await page.waitForTimeout(500); await snap('look'); } else if (seen === 4) seen = 3; }
      else if (s.sum) { const [a, b, c, d] = s.sum.match(/\d+/g).map(Number); await page.keyboard.press(a + b - c === d ? 'ArrowLeft' : 'ArrowRight'); await page.waitForTimeout(900); }
      else if (s.field && !done.has(round)) { done.add(round); const mine = words.filter((_, i) => i % 5 !== 1 && i % 3 !== 2).slice(0, 8); await page.waitForTimeout(1500); for (const [i, w] of mine.entries()) { await page.keyboard.type(w, { delay: 90 }); if (i === 4 && await page.evaluate(() => !document.querySelector('.stage.blank'))) await snap('type'); await page.keyboard.press('Space'); await page.waitForTimeout(700); } }
      else if (s.next === 'Next round') { words = []; round++; await page.click('.test .main', { timeout: 800 }).catch(() => {}); } else if (s.wrote) await page.click('.test .btn', { timeout: 800 }).catch(() => {});
      await page.waitForTimeout(120);
    }
    await page.waitForSelector('.result'); await page.waitForTimeout(1800); await snap('see');
  }
  await page.close();
};
if (!only || only === 'quick') for (const s of SIZES) await play(s, 'quick');
if (!only || only === 'test') await Promise.all(SIZES.map((s) => play(s, 'test')));
if (!only || only === 'bare') { // one place, drawn in four steps from left to right
  const js = (await build({ stdin: { contents: `import { PlaceView } from '${engine}cues/place/view.ts'; window.bare = () => { const c = document.querySelector('canvas'), v = new PlaceView(c); v.resize(); v.show('ghats', 'still'); const d = document.createElement('canvas'); d.width = 1280; d.height = 800; const g = d.getContext('2d'); [3, 2, 1, 0].forEach((n, i) => { v.bare = n; v.render(5); g.save(); g.beginPath(); const x = (k) => k * 320, s = 50; g.moveTo(i ? x(i) + s : 0, 0); g.lineTo(i < 3 ? x(i + 1) + s : 1280, 0); g.lineTo(i < 3 ? x(i + 1) - s : 1280, 800); g.lineTo(i ? x(i) - s : 0, 800); g.clip(); g.drawImage(c, 0, 0, 1280, 800); g.restore(); }); return d.toDataURL('image/png').split(',')[1]; }`, resolveDir: engine }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
  const p = await browser.newPage(); await p.setContent('<canvas style="width:1280px;height:800px"></canvas>'); await p.addScriptTag({ content: js }); await keep('bare', Buffer.from(await p.evaluate(() => window.bare()), 'base64'), 1120);
}
await browser.close(); server.close();
