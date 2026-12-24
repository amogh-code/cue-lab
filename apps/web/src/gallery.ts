import { PLACES, TUNES, type PlaceFamily, type TuneFamily } from '@engine/design/protocol.ts';
import { h, swap } from './dom.ts';
import { PLACE_NAMES, TUNE_NAMES } from './names.ts';
import { clunk, hush, onSound, playTune, setSound } from './sound.ts';
import { stage } from './stage.ts';

/** Every place to walk into and every kind of tune to play. All of them are made by code as you watch. */
export function gallery(): HTMLElement {
  let on = ''; const note = h('p', { class: 'small', 'aria-live': 'polite' }, 'No photos and no recordings. Code draws every place and plays every note, new each time.');
  const spin = (t: TuneFamily, b: HTMLElement) => {
    const stop = on === t; quiet(); if (stop) return;
    on = t; b.setAttribute('aria-pressed', 'true'); b.classList.add('wait'); setSound(true);
    playTune(t, `${t}-${Math.floor(Math.random() * 1e6)}`).then(() => b.classList.remove('wait'), () => { quiet(); note.textContent = 'That record would not play. Press it to try again.'; });
  };
  const discs = h('div', { class: 'discs' }, TUNES.map((t, i) => h('button', { type: 'button', class: 'tune', 'aria-pressed': 'false', on: { click: (e: Event) => spin(t, e.currentTarget as HTMLElement) } }, h('span', { class: 'disc', style: `--h:${(i * 67 + 20) % 360}` }), TUNE_NAMES[t])));
  const quiet = () => { on = ''; hush(); discs.querySelectorAll('.tune').forEach((b) => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('wait'); }); };
  onSound((yes) => { if (!yes && on) quiet(); });
  addEventListener('lab-closed', quiet); document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
  return h('section', { class: 'gallery', id: 'places' }, h('h2', null, 'Step inside one.'), h('div', { class: 'shots' }, PLACES.map((p) => h('button', { type: 'button', class: 'shot', on: { click: () => { quiet(); walk(p); } } }, h('img', { src: `places/${p}.webp`, alt: '', loading: 'lazy', width: 640, height: 400 }), h('b', null, PLACE_NAMES[p])))), h('h2', { id: 'tunes' }, 'Or drop a needle.'), discs, note);
}

function walk(first: PlaceFamily): void {
  let at = PLACES.indexOf(first); const before = document.activeElement as HTMLElement | null, name = h('b'), seed = () => String(Math.floor(Math.random() * 1e6));
  const to = (d: number) => { at = (at + d + PLACES.length) % PLACES.length; clunk(0.6); swap(name, PLACE_NAMES[PLACES[at]]); void stage.show(PLACES[at], seed()); }, leave = () => { removeEventListener('keydown', keys); box.remove(); document.body.classList.remove('testing'); before?.focus({ preventScroll: true }); dispatchEvent(new Event('lab-closed')); };
  const keys = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); if (e.key === 'ArrowRight') to(1); if (e.key === 'ArrowLeft') to(-1); };
  const box = h('div', { class: 'test walk', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Look around' }, h('div', { class: 'top' }, h('button', { type: 'button', class: 'quit', 'aria-label': 'Close', on: { click: leave } }, '×')), h('div', { class: 'under' }, h('div', { class: 'rate' }, h('button', { type: 'button', class: 'btn', 'aria-label': 'Previous place', on: { click: () => to(-1) } }, '‹'), h('span', { class: 'plate' }, name), h('button', { type: 'button', class: 'btn', 'aria-label': 'Next place', on: { click: () => to(1) } }, '›'))));
  document.body.append(box); document.body.classList.add('testing'); stage.moveTo(box); swap(name, PLACE_NAMES[first]); void stage.show(first, 'still'); addEventListener('keydown', keys); box.querySelector('button')!.focus({ preventScroll: true });
}
