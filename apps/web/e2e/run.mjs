// Plays the whole site in a real browser: the start page, the one-minute game, then a full test, at laptop and phone size.
// Needs Playwright (npm i -g playwright) and Chrome. Run after `npm run build`: npm run e2e
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`);
const dist = new URL('../dist', import.meta.url).pathname, types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', jpg: 'image/jpeg' };
const server = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; if (p.includes('..') || !existsSync(dist + p)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'text/plain' }).end(readFileSync(dist + p)); }).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const only = process.argv[2]; // node run.mjs place
const run = async (name, size, sense) => {
  if (only && only !== sense) return;
  const page = await (await browser.newContext(size)).newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { const A = window.AudioContext; window.heard = 0; window.AudioContext = class extends A { constructor(...a) { super(...a); window.heard++; } }; });
  await page.goto(`http://localhost:${server.address().port}/?fast=1`); await page.waitForURL('**/play.html?fast=1'); await page.waitForSelector('.lever'); const text = (s) => page.locator(s).first().textContent();
  assert.equal(await text('h1'), 'Pull the lever.');
  const seen = [];
  for (let i = 0; i < 9; i++) { await page.click('.lever'); await page.waitForTimeout(1300); if (i < 8) seen.push(await text('.hero .plate')); }
  for (let i = 0; i < 4; i++) { await page.click('.hero .two .btn'); await page.waitForTimeout(330); }
  await page.keyboard.type(`${seen[0]} ${seen[1]} `); await page.click('.hero .wide');
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(1200); await page.keyboard.type(`${seen.slice(2).join(' ')} `); await page.click('.hero .wide'); }
  assert.equal(await page.evaluate(() => window.heard), 0, 'sound is off until someone asks for it');
  await page.waitForSelector('.reveal'); const lit = await page.locator('.frames .lit').count(); assert.equal(await page.locator('.frames .off').count(), 0); assert.equal(Number((await text('.reveal .big')).match(/\d+/)?.[0] ?? 0), lit, 'gold frames match the headline');
  await page.click('.hero .main'); await page.click(`.tile.${sense}`);
  if (sense === 'smell') { for (const i of [0, 2, 5, 7]) await page.locator('.cupbtn').nth(i).click(); }
  if (sense !== 'place') await page.click('.test .main');
  await page.waitForSelector('.how'); await page.click('.test .main');
  let words = new Set(), typed = 0, rounds = 0;
  for (const end = Date.now() + 120000; Date.now() < end;) {
    const s = await page.evaluate(() => ({ plate: document.querySelector('.test .plate')?.textContent, sum: !!document.querySelector('.test .sum'), field: !!document.querySelector('.test .field'), next: !!document.querySelector('.test .pick .main'), wrote: /write any/.test(document.querySelector('.test h2')?.textContent ?? ''), done: !!document.querySelector('.result') }));
    if (s.done) break;
    if (s.plate) words.add(s.plate); else if (s.sum) await page.keyboard.press('ArrowLeft');
    else if (s.field && words.size) { rounds++; const mine = [...words].slice(0, 6); typed += mine.length; words = new Set(); for (const w of mine) await page.keyboard.type(`${w} `); }
    else if (s.wrote) await page.click('.test .btn', { timeout: 500 }).catch(() => {}); else if (s.next) await page.click('.test .main', { timeout: 500 }).catch(() => {}); // a button that has just gone must not hold up the next round
    await page.waitForTimeout(50);
  }
  assert.ok(await page.locator('.result').count(), `the test never finished: ${(await page.locator('.test').innerText()).slice(0, 200)}`); assert.equal(rounds, 3); const got = (await page.locator('.rows .row b').allTextContents()).reduce((a, b) => a + Number(b), 0);
  assert.equal(got, typed, 'every remembered word is counted once'); assert.deepEqual(errors, []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
  console.log(`ok ${name}, ${sense}: ${typed} words typed, ${got} counted`); await page.close();
};
const LAPTOP = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, AT = `http://localhost:${server.address().port}/`;
/** The start page and the way in, the instruction sheet, and what happens when things go wrong. */
const doors = async (name, size) => {
  if (only && only !== 'doors') return;
  const context = await browser.newContext(size), page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const fits = async (where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where} scrolls sideways`), gone = () => page.waitForSelector('.test', { state: 'detached' });
  await page.goto(AT); const box = await page.locator('.go .start').boundingBox(); assert.ok(box.y + box.height <= size.viewport.height, 'Start is on the first screen'); assert.equal(await page.locator('.again').isVisible(), false);
  await page.click('.picks button >> nth=1'); await page.waitForFunction(() => document.querySelector('.picks .won b').textContent === '11.4'); await fits('the start page'); await page.evaluate(() => scrollTo(0, 0));
  if (size.hasTouch) await page.tap('.go .start'); else { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Enter'); }
  await page.waitForURL('**/play.html'); await page.waitForSelector('.lever'); assert.equal(await text(page, 'h1'), 'Pull the lever.');
  await page.goto(AT); if (!size.hasTouch) assert.ok(await page.locator('.again').isVisible(), 'a returning visitor is welcomed back');
  await page.click('.skip'); await page.waitForSelector('.tiles');
  await page.click('.tile.music'); await page.click('.pick .btn:not(.main)'); assert.equal(await text(page, '.test h2'), 'Turn the volume up.'); await page.click('.pick .btn:not(.main)'); await page.click('.tile.place'); await page.click('.test .main'); await page.waitForSelector('.steps i');
  await page.waitForTimeout(700); await page.click('.quit'); assert.match(await text(page, '.quit'), /Leave/); await page.click('.quit'); await gone();
  await page.locator('.tune').nth(2).scrollIntoViewIfNeeded(); await page.locator('.tune').nth(2).click(); await page.waitForFunction(() => !document.querySelector('.tune.wait')); assert.equal(await page.getAttribute('.horn', 'aria-pressed'), 'true'); await page.click('.horn'); assert.equal(await page.locator('.tune[aria-pressed=true]').count(), 0, 'the sound button stops the record');
  await page.route('**/data/results.json', (r) => r.abort()); await page.reload(); await page.waitForSelector('.sofar .btn'); assert.match(await text(page, '.sofar .btn'), /Try again/);
  await page.unroute('**/data/results.json'); await page.route('**/data/results.json', (r) => r.fulfill({ json: { sessions: 0, people: 0, left: 0, by: {} } })); await page.click('.sofar .btn'); await page.waitForSelector('.odo:not(.wait)'); assert.match(await text(page, '.sofar .btn'), /first/);
  await page.route('**/app.js', (r) => r.abort()); await page.goto(`${AT}play.html`); await page.waitForSelector('.boot.stuck .btn'); await page.unroute('**/app.js');
  await page.goto(`${AT}play.html#studies`); await page.reload(); await page.waitForSelector('#studies'); await fits('the tool'); assert.deepEqual(errors, []);
  console.log(`ok ${name}: start page, skip, sound, leaving, a scoreboard that is down, a page that will not load`); await context.close();
};
const text = (page, s) => page.locator(s).first().textContent();
await doors('laptop', LAPTOP); await doors('phone', PHONE);
await run('laptop', LAPTOP, 'place'); await run('phone', PHONE, 'music'); await run('phone', PHONE, 'smell');
await browser.close(); server.close();
