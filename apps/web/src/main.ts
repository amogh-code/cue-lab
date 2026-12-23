import { coin } from './coin.ts';
import { h, swap } from './dom.ts';
import { gallery } from './gallery.ts';
import { hero } from './hero.ts';
import { mindlab } from './mindlab.ts';
import { results, small } from './more.ts';
import { onSound, setSound, soundOn } from './sound.ts';
import { studies } from './studies.ts';
import { openTest } from './test.ts';

const app = document.getElementById('app')!, test = () => void openTest(), say = (window as unknown as { stuck?(text: string): void }).stuck;
/** Bottom right, across from the dot: sound is off until this is pressed or a record is played. */
const horn = h('button', { type: 'button', class: 'horn', 'data-solid': true, on: { click: () => setSound(!soundOn()) } }, h('svg:svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('svg:path', { d: 'M4 9.500v5h4l5 4v-13l-5 4z', fill: 'currentColor' }), h('svg:path', { class: 'waves', d: 'M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11' }), h('svg:path', { class: 'mute', d: 'M16.500 9.500l5 5M21.500 9.500l-5 5' })));
onSound((on) => { horn.setAttribute('aria-pressed', String(on)); horn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); });
try {
  swap(app, hero(test), coin(test), mindlab(), studies(), gallery(), results(test), small()); document.body.append(horn);
  try { localStorage.setItem('cue-lab-been', '1'); } catch { /* a private window forgets */ }
  if (location.hash === '#test') { history.replaceState(null, '', location.pathname + location.search); test(); } else if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch (e) { console.error(e); swap(app, h('div', { class: 'boot' }, h('i'), h('p'), h('a', { class: 'btn', href: 'play.html' }, 'Try again'))); say?.('Something broke while loading.'); }
