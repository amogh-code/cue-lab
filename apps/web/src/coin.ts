import { calm, h, sleep } from './dom.ts';
import { clunk } from './sound.ts';

/** The idea of the real test in one toss: a coin, not a person, picks which place comes back. */
export function coin(openTest: () => void): HTMLElement {
  const sides = ['pines', 'dunes'].map((p, i) => h('figure', { class: 'half' }, h('img', { src: `places/${p}.webp`, alt: '' }), h('figcaption', null, i ? 'anchor, lemon' : 'violin, brick')));
  const face = h('span', { class: 'faces' }, h('span', null, h('img', { src: 'places/pines.webp', alt: '' })), h('span', null, h('img', { src: 'places/dunes.webp', alt: '' })));
  let turns = 0, busy = false, side = 0;
  const toss = async () => {
    if (busy) return; busy = true; sides.forEach((s) => s.classList.remove('won', 'lost')); clunk(0.5); const next = crypto.getRandomValues(new Uint8Array(1))[0] & 1; turns += 4 + ((next - side + 2) % 2); side = next;
    button.style.setProperty('--turns', String(turns)); if (!calm()) button.animate([{ translate: '0 0' }, { translate: '0 -190px', easing: 'cubic-bezier(.4,0,.9,.6)' }, { translate: '0 0' }, { translate: '0 -26px' }, { translate: '0 0' }], { duration: 1050, easing: 'cubic-bezier(.1,.5,.5,1)' });
    await sleep(calm() ? 50 : 850); clunk(0.8); sides[side].classList.add('won'); sides[1 - side].classList.add('lost'); busy = false;
  };
  const button = h('button', { type: 'button', class: 'coin', 'aria-label': 'Toss the coin', on: { click: () => void toss() } }, face);
  return h('section', { class: 'tossing', id: 'test' }, h('h2', null, 'Toss the coin.'), h('div', { class: 'table' }, sides[0], button, sides[1]), h('p', { class: 'lead' }, 'Only one place comes back, and nobody gets to pick it. That is what makes the test fair.'), h('button', { type: 'button', class: 'btn main', on: { click: openTest } }, 'Take the seven-minute test'));
}
