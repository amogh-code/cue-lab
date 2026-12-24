import { Rng } from '@engine/core/rng.ts';
import { remember } from '@engine/mind/mind.ts';
import { calm, h, Spring, swap } from './dom.ts';
import { once } from './shell.ts';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;

/**
 * Two ways to test a trick, on the same made-up people. The people are the engine's memory model, fitted to real recall lists.
 * What nobody knows, how much places help, is what the dial sets.
 */
const PEOPLE = 500, STICK = [0, 0.7, 1.4, 2.2, 3.2], GROUPS = Array.from({ length: 16 }, (_, i) => i >> 1), ALL = [0, 1, 2, 3, 4, 5, 6, 7];
interface Tally { first: number; more: number; lit: number; dark: number; n: number }
const tallies = STICK.map((): Tally => ({ first: 0, more: 0, lit: 0, dark: 0, n: 0 }));
/** One person: the words keep their strength from try to try, and everything else is chance. */
const one = (t: Tally, stick: number, i: number): void => {
  const go = (attempt: number, back: number[]) => { const word = new Rng('about', 'word', i), luck = new Rng('about', 'try', attempt, i); return remember({ groups: GROUPS, back, stick }, { normal: () => word.normal(), float: () => luck.float() } as Rng); };
  const first = new Set(go(1, [])); t.first += first.size; for (const w of go(2, ALL)) if (!first.has(w)) t.more++;
  const coin = new Rng('about', 'coin', i), back: number[] = []; for (let g = 0; g < 8; g += 2) back.push(g + coin.int(2));
  for (const w of go(3, coin.shuffle(back))) if (back.includes(GROUPS[w])) t.lit++; else t.dark++;
  t.n++;
};
let at = 0, busy = 0;
const work = (): void => {
  busy = 0; const end = performance.now() + 6, order = [at, ...STICK.keys()].filter((k) => tallies[k].n < PEOPLE); if (!order.length) return;
  const k = order[0]; while (performance.now() < end && tallies[k].n < PEOPLE) one(tallies[k], STICK[k], tallies[k].n);
  if (k === at) draw(); busy = requestAnimationFrame(work);
};

/** A window for each place, and a bar that has weight. */
const windows = (lit: (i: number) => boolean) => h('div', { class: 'lights' }, ['reef', 'pines', 'city', 'dunes', 'library', 'mars', 'harbour', 'orbit'].map((p, i) => h('i', { class: lit(i) ? 'on' : '' }, h('img', { src: `places/${p}.webp`, alt: '' }))));
const bar = (name: string, tone: string) => { const fill = h('i', { class: tone }), num = h('b', null, '…'), s = new Spring(0, (x) => { fill.style.transform = `scaleX(${Math.max(0, x / 9)})`; }, 90, 9); return { el: h('div', { class: 'bar' }, h('span', null, name), h('div', { class: 'pipe' }, fill), num), set: (x: number, text: string) => { s.to(x); num.textContent = text; } }; };
const more = bar('New words on the second try', 'gold'), lit = bar('Place came back', 'gold'), dark = bar('Place stayed away', 'plain'), rigs = document.querySelectorAll('.rig'), stamps = document.querySelectorAll<HTMLElement>('.stamp');
swap(rigs[0], windows(() => true), more.el); swap(rigs[1], windows((i) => [0, 3, 5, 6].includes(i)), lit.el, dark.el);
let shown = '';
const draw = (): void => {
  const t = tallies[at]; if (!t.n) return; const m = t.more / t.n, a = t.lit / t.n, b = t.dark / t.n, gap = a - b;
  more.set(m, `+${m.toFixed(1)}`); lit.set(a, a.toFixed(1)); dark.set(b, b.toFixed(1)); if (t.n < PEOPLE) return;
  const key = String(at); if (shown === key) return; shown = key;
  const say = (el: HTMLElement, text: string, good: boolean) => { swap(el, h('span', { class: good ? 'right' : 'wrong' }, text)); if (!calm()) el.firstElementChild!.animate([{ transform: 'scale(1.7) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.94) rotate(-5deg)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 340, easing: 'ease-in' }); };
  say(stamps[0], 'It works!', at > 0); say(stamps[1], gap < 0.25 ? 'It does nothing.' : gap < 1.2 ? 'It helps a little.' : 'It helps.', true);
  $('.tell').textContent = at === 0 ? 'These people can’t even see the places. A second try finds more words anyway, and the easy test calls that magic.' : 'The easy test says the same thing every time. The coin tells you how much.';
};
const dial = $<HTMLInputElement>('.dial input'), turn = () => { at = +dial.value; dial.style.setProperty('--at', String(at / 4)); draw(); if (!busy) busy = requestAnimationFrame(work); };
dial.addEventListener('input', turn); once($('.duel'), 0.15, turn);

/** The zeros fill from their pictures, and the first one is asked for live. */
fetch('https://raw.githubusercontent.com/amogh-code/cue-lab/main/data/results.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(({ people }: { people: number }) => {
  if (!people) return; $('#count').textContent = String(people); $('#count-say').textContent = `${people === 1 ? 'person' : 'people'} counted so far.${people < 100 ? ' Far too few to say anything.' : ''}`;
}).catch(() => { $('#count').textContent = '?'; $('#count-say').textContent = 'people counted. The tally lives on GitHub, and it did not answer.'; });

// Kept apart from store.ts, which would pull the word lists onto this page.
const KEY = 'cue-lab-1', erase = $<HTMLButtonElement>('#erase');
let n = 0; try { n = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as { done?: unknown[] }).done?.length ?? 0; } catch { /* nothing kept */ }
if (n) { erase.textContent = `Erase my ${n === 1 ? 'visit' : `${n} visits`}`; erase.disabled = false; }
erase.addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } erase.textContent = 'Erased'; erase.disabled = true; });
