import { freshId, Rng } from '@engine/core/rng.ts';
import { PLACES, type PlaceFamily } from '@engine/design/protocol.ts';
import { sums } from '@engine/design/plan.ts';
import { scoreRecall } from '@engine/score/recall.ts';
import { sessionWords } from '@engine/words/lists.ts';
import { h, sleep, swap } from './dom.ts';
import { wordEntry } from './entry.ts';
import { stage } from './stage.ts';
import { lever, reel } from './toy.ts';

const COUNT = 8, FIRST: PlaceFamily = 'ghats';
type Phase = 'idle' | 'study' | 'sums' | 'recall' | 'again' | 'end';

/** The picture viewer: the first thing you see, and a one-minute taste of the whole experiment. */
export function hero(openTest: () => void): HTMLElement {
  const ring = PLACES.slice(), wheel = reel(ring), glass = h('div', { class: 'glass' }), say = h('p', { class: 'say', 'aria-live': 'polite' }), title = h('h1', null, 'Pull the lever.'), hint = h('small', { class: 'mouse' }, 'or press ', h('kbd', null, 'Enter'));
  const aperture = h('div', { class: 'aperture' }, glass);
  let phase: Phase = 'idle', at = -1, busy = false, rng = new Rng(freshId()), order: PlaceFamily[] = [], words: string[] = [], back: number[] = [], shown = -1, first = new Set<string>(), later = new Set<string>();
  const handle = lever(() => void pull());

  const deal = () => { rng = new Rng(freshId()); order = rng.shuffle(PLACES.filter((p) => p !== FIRST)).slice(0, COUNT); words = sessionWords(freshId(), 0).slice(0, COUNT).map((w) => w.text); back = []; for (let i = 0; i < COUNT; i += 2) back.push(i + rng.int(2)); rng.shuffle(back); first = new Set(); later = new Set(); at = shown = -1; };
  const plate = (text: string) => h('div', { class: 'plate' }, text);
  const mode = (p: Phase) => { phase = p; root.dataset.phase = p; };

  async function pull(): Promise<void> {
    if (busy) return;
    if (phase === 'idle' || phase === 'end') { deal(); mode('study'); }
    if (phase === 'study') {
      at++; wheel.turn(1);
      if (at >= COUNT) return void doSums();
      busy = true; swap(glass); say.textContent = at ? `${COUNT - at} to go` : 'Remember each word. Pull for the next.';
      await stage.show(order[at], 'demo'); swap(glass, plate(words[at]));
      if (at + 1 < COUNT) setTimeout(() => stage.prepare(order[at + 1] ?? FIRST, 'demo'), 260);
      await sleep(650); busy = false;
    } else if (phase === 'again') void nextBack();
  }

  async function doSums(): Promise<void> {
    mode('sums'); say.textContent = 'Quick, before they settle: true or false?'; await stage.show(null);
    let left = 4; const list = sums(freshId(), 0, 4);
    const ask = () => {
      if (!left) return void recall();
      const s = list[--left];
      swap(glass, h('div', { class: 'sum' }, h('b', null, s.text), h('div', { class: 'two' }, ['True', 'False'].map((t, i) => h('button', { type: 'button', class: 'btn', 'data-key': i ? '→' : '←', on: { click: (e: Event) => { const b = e.currentTarget as HTMLElement; if (b.parentElement!.querySelector('.yes, .no')) return; b.classList.add(s.correct === (i === 0) ? 'yes' : 'no'); setTimeout(ask, 230); } } }, t)))));
    };
    ask();
  }

  const box = wordEntry(() => words);
  function recall(): void {
    mode('recall'); say.textContent = 'Which words can you remember?'; box.clear();
    const done = h('button', { type: 'button', class: 'btn wide', on: { click: () => { box.flush(); first = new Set(scoreRecall(box.typed, words).recalled.keys()); mode('again'); shown = -1; void nextBack(); } } }, "That's all I have");
    box.onadd = box.onempty = null; swap(glass, h('div', { class: 'ask' }, box.el, done)); box.field.focus({ preventScroll: true });
  }

  async function nextBack(): Promise<void> {
    if (busy) return; box.flush(); collect(); shown++;
    if (shown >= back.length) return void end();
    busy = true; const i = back[shown], where = order[i]; wheel.turn(1);
    say.textContent = shown ? 'And here?' : 'What was the word here?';
    box.clear(); swap(glass); await stage.show(where, 'demo');
    const next = h('button', { type: 'button', class: 'btn wide', on: { click: () => handle.pull() } }, 'Next');
    box.onadd = () => collect(); box.onempty = () => handle.pull(); swap(glass, h('div', { class: 'ask low' }, box.el, next)); box.field.focus({ preventScroll: true }); busy = false;
  }
  const collect = () => { if (phase !== 'again') return; for (const w of scoreRecall(box.typed, words).recalled.keys()) if (!first.has(w)) later.add(w); };

  async function end(): Promise<void> {
    mode('end'); await stage.show(null);
    const gain = [...later].filter((w) => back.includes(words.indexOf(w))).length;
    say.textContent = 'Pull to play again';
    swap(glass, h('div', { class: 'reveal' },
      h('p', { class: 'big' }, gain ? `The places gave you ${gain} more.` : first.size >= 7 ? 'You hardly needed the places.' : 'The places gave you nothing new.'),
      h('div', { class: 'frames' }, order.map((p, i) => { const w = words[i], lit = later.has(w) && back.includes(i), on = !lit && (first.has(w) || later.has(w)); return h('figure', { class: on ? 'on' : lit ? 'lit' : 'off', style: `--i:${i}` }, h('img', { src: `places/${p}.webp`, alt: '' }), h('figcaption', null, w)); })),
      h('p', { class: 'small' }, 'But a second try always helps, so this game cheats. The real test can\'t.'),
      h('button', { type: 'button', class: 'btn main', on: { click: openTest } }, 'Take the real test')));
  }

  const root = h('section', { class: 'hero', id: 'top' }, h('div', { class: 'body' },
    h('div', { class: 'reelwrap' }, wheel.el), h('div', { class: 'face' }, aperture, handle.el), h('div', { class: 'foot' }, title, say, hint)));
  root.dataset.phase = 'idle';
  // On a laptop the whole game runs from the keyboard: Enter pulls the lever, arrows answer the sums.
  addEventListener('keydown', (e: KeyboardEvent) => {
    const on = document.activeElement, r = root.getBoundingClientRect(); if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains('testing') || r.bottom < innerHeight * 0.5) return;
    if (e.key === 'Enter' && (!on || on === document.body) && phase !== 'sums' && phase !== 'recall') { e.preventDefault(); handle.pull(); }
    if (phase === 'sums' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); glass.querySelectorAll<HTMLElement>('.two .btn')[e.key === 'ArrowLeft' ? 0 : 1]?.click(); }
  });
  stage.moveTo(aperture); stage.set(FIRST);
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !document.body.classList.contains('testing')) { const here = stage.el.parentElement !== aperture; stage.moveTo(aperture); if (here) stage.set(phase === 'study' ? order[at] : phase === 'again' ? order[back[shown]] : phase === 'idle' ? FIRST : null, phase === 'idle' ? 'still' : 'demo'); } }, { threshold: 0.25 }).observe(root);
  return root;
}
