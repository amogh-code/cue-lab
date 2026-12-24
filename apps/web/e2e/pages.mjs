// Tries the pages around the tool at seven screen sizes: every way in, every toy by mouse or finger and by keyboard.
// Needs Playwright and Chrome. Run after `npm run build`: npm run pages. Give an address to try the live site, and sizes to try only those: node pages.mjs https://…/ 390x844
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`);
const dist = process.env.DIST ?? new URL('../dist', import.meta.url).pathname, types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', jpg: 'image/jpeg' };
const server = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; if (p.includes('..') || !existsSync(dist + p)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'text/plain' }); r.end(readFileSync(dist + p)); }).listen(0);
const words = process.argv.slice(2), AT = words.find((w) => w.startsWith('http')) ?? `http://localhost:${server.address().port}/`, only = words.filter((w) => /^\d+x\d+$/.test(w)), SIZES = ['1440x900', '1280x680', '820x1180', '390x844', '360x640', '320x568', '844x390'].filter((s) => !only.length || only.includes(s)).map((s) => s.split('x').map(Number)), PAGES = { '': 'Home', 'product.html': 'Product', 'about.html': 'About', 'made.html': 'How it’s made' };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.HTTPS_PROXY && AT.startsWith('https') ? { proxy: { server: process.env.HTTPS_PROXY } } : {}) });

for (const [width, height] of SIZES) {
  const touch = width < 1000, context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const cdp = await context.newCDPSession(page), $ = (s) => page.locator(s).first(), text = (s) => $(s).textContent(), where = `${width}x${height}`, rest = (ms) => page.waitForTimeout(ms);
  const see = async (s, n = 0) => { await page.locator(s).nth(n).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await rest(120); };
  const spot = async (s, n = 0) => { await see(s, n); const b = await page.locator(s).nth(n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2, b]; };
  const press = async (s, n = 0) => { const [x, y] = await spot(s, n); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await rest(120); };
  /** A real drag: finger events on touch screens, the mouse elsewhere. */
  const drag = async (x0, y0, x1, y1) => { const step = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    if (touch) { const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] }); await send('touchStart', [x0, y0]); for (let i = 1; i <= 10; i++) { await send('touchMove', step(i / 10)); await rest(16); } await send('touchEnd'); }
    else { await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(...step(i / 10)); await page.mouse.up(); } await rest(150); };
  const slide = async (s, to) => { const [, y, b] = await spot(s), v = await $(s).evaluate((e) => (e.value - e.min) / (e.max - e.min)), x = (k) => b.x + 23 + (b.width - 46) * k; await drag(x(v), y, x(to), y); };

  for (const [path, name] of Object.entries(PAGES)) {
    await page.goto(AT + path); await rest(500); const at = `${name} at ${where}`;
    assert.equal((await text('.tabs [aria-current]')).trim(), name, at); assert.equal(await page.locator('.tabs li a').count(), 4);
    const start = await page.evaluate(() => [...document.querySelectorAll('a[href="play.html"]')].some((a) => { const r = a.getBoundingClientRect(); return r.height >= 40 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth && a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })); assert.ok(start, `Start is in sight: ${at}`);
    const corner = await page.evaluate(() => [...document.querySelectorAll('main button, main a, main input, main h1, .low-go')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.left < 226 && r.right > 0 && r.bottom > innerHeight - 76 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => `${e.tagName}.${e.className} ${e.textContent.trim().slice(0, 20)}`)); assert.deepEqual(corner, [], `the corner with the credit is clear: ${at}`);
    const broken = await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.7) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 110)); } await new Promise((r) => setTimeout(r, 300)); return [...document.images].filter((i) => i.getClientRects().length && !(i.complete && i.naturalWidth)).map((i) => i.currentSrc || i.src); }); assert.deepEqual(broken, [], `pictures load: ${at}`);
    const side = await page.evaluate((w) => { scrollTo({ left: 300, top: 0, behavior: 'instant' }); const x = scrollX; scrollTo({ left: 0, top: 0, behavior: 'instant' }); return [x, document.documentElement.scrollWidth <= w, innerWidth <= w]; }, width); assert.deepEqual(side, [0, true, true], `nothing off the side: ${at}`);
    const faults = await page.evaluate(async (touch) => { const out = [];
      for (const e of document.querySelectorAll('a[href], button, input, summary')) { const s = getComputedStyle(e); if (e.disabled || s.visibility === 'hidden' || !e.getClientRects().length || e.closest('details:not([open]) > :not(summary)')) continue; if (e.closest('.tabs')) scrollTo({ top: 0, behavior: 'instant' }); else if (s.position !== 'fixed') { e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); }
        const r = e.getClientRects()[0], t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), id = (e.textContent || e.getAttribute('aria-label') || e.className).trim().slice(0, 30); if (!t || !(e.contains(t) || t.contains(e))) out.push(`covered: ${id} by ${t?.tagName}.${t?.className}`); if (touch && r.height < 44 && !e.closest('p, li')) out.push(`small: ${id} ${Math.round(r.height)}px`); }
      return out; }, touch); assert.deepEqual(faults, [], `everything can be pressed: ${at}`);
  }

  // Product: six studies, by tap, by carrying and by keyboard.
  await page.goto(`${AT}product.html`); await rest(400); assert.equal(await page.locator('.tray .weight').count(), 6);
  await press('.tray .weight'); assert.equal(await page.locator('.beam .weight').count(), 1, 'a tap drops one study'); assert.match(await text('.verdict'), /1975/);
  { const [x, y] = await spot('.tray .weight'), b = await $('.beam').boundingBox(); await drag(x, y, b.x + b.width * 0.3, b.y - 20); await rest(300); assert.equal(await page.locator('.beam .weight').count(), 2, `carrying drops one study, at ${where}`); assert.ok(await page.locator('.beam .weight.no').count(), 'the study picks its side, not the hand'); }
  while (await page.locator('.tray .weight').count()) { await $('.tray .weight').focus(); await page.keyboard.press('Enter'); await rest(150); }
  await page.waitForFunction(() => /Dead level/.test(document.querySelector('.verdict').textContent), null, { timeout: 9000 });
  await see('.player'); const mark = () => page.locator('.marks button').evaluateAll((all) => all.findIndex((b) => b.classList.contains('on')));
  assert.equal(await mark(), 0); await press('.player .lever'); await rest(500); assert.equal(await mark(), 1, 'the lever moves on'); { const [x, y, b] = await spot('.aperture'); await drag(x + b.width * 0.3, y, x - b.width * 0.3, y); await rest(500); assert.equal(await mark(), 2, `a swipe moves on, at ${where}`); } await press('.marks button', 0); await rest(500); assert.equal(await mark(), 0);
  await $('.player .lever').focus(); await page.keyboard.press('Enter'); await rest(600); assert.equal(await mark(), 1, 'the lever works from the keyboard');

  // About: the dial, both ways.
  await page.goto(`${AT}about.html`); await see('.duel'); await page.waitForFunction(() => document.querySelectorAll('.stamp span').length === 2, null, { timeout: 30000 });
  assert.deepEqual(await page.locator('.stamp').allTextContents(), ['It works!', 'It does nothing.']); await slide('.dial input', 1); await page.waitForFunction(() => document.querySelectorAll('.stamp')[1].textContent === 'It helps.', null, { timeout: 30000 }); assert.equal(await $('.dial input').inputValue(), '4', `the dial can be dragged, at ${where}`);
  await $('.dial input').focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft'); await page.waitForFunction(() => document.querySelectorAll('.stamp')[1].textContent === 'It does nothing.', null, { timeout: 30000 });
  assert.ok(await $('#erase').isDisabled(), 'nothing to erase yet'); await page.evaluate(() => localStorage.setItem('cue-lab-1', JSON.stringify({ done: [{}, {}] }))); await page.reload(); await rest(300); assert.equal(await text('#erase'), 'Erase my 2 visits'); await press('#erase'); assert.equal(await text('#erase'), 'Erased'); assert.equal(await page.evaluate(() => localStorage.getItem('cue-lab-1')), null);

  // How it's made: the drawing, the viewer, the dealer, the marker, the chart.
  await page.goto(`${AT}made.html`); await page.waitForSelector('.draw.live'); await rest(2600); const edge = () => $('.draw').evaluate((e) => e.style.getPropertyValue('--edge'));
  await slide('.rail input', 1); assert.ok(+(await $('.rail input').inputValue()) > 2.9, `the drawing can be dragged, at ${where}`); await page.waitForFunction(() => document.querySelector('.draw').style.getPropertyValue('--edge') === '-1', null, { timeout: 9000 }); await $('.rail input').focus(); for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowLeft'); await rest(1200); assert.notEqual(await edge(), '-1');
  const was = await text('.draw-count'); assert.match(was, /triangles in/); if (await $('.draw-new').isVisible()) { await press('.draw-new'); await rest(600); assert.notEqual(await text('.draw-count'), was); } // a phone on its side has no room for this button
  await see('.blow'); await page.waitForFunction(() => +document.querySelector('.blow').style.getPropertyValue('--open') > 0.95, null, { timeout: 9000 }); const labels = await page.locator('.parts li').evaluateAll((all) => { const r = all.map((e) => e.getBoundingClientRect()).sort((a, b) => a.top - b.top); return [r.every((q, i) => !i || q.top >= r[i - 1].bottom - 1), Math.max(...r.map((q) => q.right))]; }); assert.ok(labels[0], `labels do not touch, at ${where}`); assert.ok(labels[1] <= width, `labels stay on the screen, at ${where}`);
  await slide('.blow-pull', 0); await page.waitForFunction(() => +document.querySelector('.blow').style.getPropertyValue('--open') < 0.05, null, { timeout: 9000 });
  const seal = await text('.seal code'); await press('#seed'); await page.keyboard.press('Control+A'); await page.keyboard.type('mango'); assert.notEqual(await text('.seal code'), seal); await page.keyboard.press('Control+A'); await page.keyboard.type('lemon'); assert.equal(await text('.seal code'), seal, 'the same word deals the same test'); assert.equal(await page.locator('.hand .lit').count(), 2);
  await press('.spell-box'); for (const [t, say] of [['biskit', /^Counts/], ['basket', /^Doesn’t/]]) { await page.keyboard.press('Control+A'); await page.keyboard.type(t); assert.match(await text('.spell-say'), say); } await press('.spell-ideas button', 1); assert.match(await text('.spell-say'), /^Counts/);
  for (let i = 0; i < 3; i++) { await press('.plot-tabs button', i); assert.equal(await page.locator('.plot-tabs button').nth(i).getAttribute('aria-pressed'), 'true'); assert.ok(await page.locator('.plot .real').count() > 8); } await press('.plot-draw svg'); assert.equal(await $('.plot .tip').getAttribute('opacity'), '1', 'the chart answers');
  await press('.papers summary'); assert.equal(await page.locator('.sources li').count(), 9);

  // The way through: from any page into the tool, and old links.
  for (const path of ['product.html', 'about.html', 'made.html']) { await page.goto(AT + path); await rest(300); const sel = await $('a.tab-go').isVisible() ? 'a.tab-go' : 'a.low-go', b = await $(sel).boundingBox(); if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForURL('**/play.html'); }
  await page.goto(`${AT}how.html`); await page.waitForURL('**/made.html'); await page.goto(`${AT}how.html#cannot`); await page.waitForURL('**/about.html#cannot');
  for (const [hash, s] of [['mind', '#mind'], ['studies', '#studies'], ['places', '#places'], ['tunes', '#tunes']]) { await page.goto(`${AT}product.html`); await page.locator(`a[href="play.html#${hash}"]`).click(); await page.waitForURL(`**/play.html#${hash}`); await page.waitForSelector(s); await page.waitForFunction((s) => { const t = document.querySelector(s).getBoundingClientRect().top; return t > -80 && t < innerHeight * 0.7; }, s, { timeout: 9000 }); }
  assert.deepEqual(errors, [], where); console.log(`ok ${where}: four pages, every toy by ${touch ? 'finger' : 'mouse'} and by keyboard, every way in`); await context.close();
}
await browser.close(); server.close();
