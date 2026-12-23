// Plays the whole site in a real browser: the one-minute game, then a full test, at laptop and phone size.
// Needs Playwright (npm i -g playwright) and Chrome. Run after `npm run build`: npm run e2e
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`);
const dist = new URL('../dist', import.meta.url).pathname, types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', jpg: 'image/jpeg' };
const server = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; if (p.includes('..') || !existsSync(dist + p)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'text/plain' }).end(readFileSync(dist + p)); }).listen(4610);
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const only = process.argv[2]; // node run.mjs place
const run = async (name, size, sense) => {
  if (only && only !== sense) return;
  const page = await (await browser.newContext(size)).newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:4610/?fast=1'); const text = (s) => page.locator(s).first().textContent();
  assert.equal(await text('h1'), 'Pull the lever.');
  const seen = [];
  for (let i = 0; i < 9; i++) { await page.click('.lever'); await page.waitForTimeout(1300); if (i < 8) seen.push(await text('.hero .plate')); }
  for (let i = 0; i < 4; i++) { await page.click('.hero .two .btn'); await page.waitForTimeout(330); }
  await page.keyboard.type(`${seen[0]} ${seen[1]} `); await page.click('.hero .wide');
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(1200); await page.keyboard.type(`${seen.slice(2).join(' ')} `); await page.click('.hero .wide'); }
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
await run('laptop', { viewport: { width: 1280, height: 800 } }, 'place');
await run('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'music');
await run('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'smell');
await browser.close(); server.close();
