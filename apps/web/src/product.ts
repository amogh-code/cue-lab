import type { PlaceFamily } from '@engine/design/protocol.ts';
import { calm, h, Spring, swap } from './dom.ts';
import { once } from './shell.ts';
import { dress } from './sleeves.ts';
import { lever } from './toy.ts';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
dress();

/** Six real studies, one weight each. What they found decides the side; nobody gets to choose. */
interface Weight { year: number; pic: PlaceFamily; helps: boolean; say: string; who: string; url: string }
const WEIGHTS: Weight[] = [
  { year: 1975, pic: 'reef', helps: true, say: 'Divers remembered more words in the place where they learned them.', who: 'Godden and Baddeley', url: 'https://doi.org/10.1111/j.2044-8295.1975.tb01468.x' },
  { year: 2021, pic: 'harbour', helps: false, say: 'New divers, same test. The place made no difference.', who: 'Murre', url: 'https://doi.org/10.1098/rsos.200724' },
  { year: 2010, pic: 'train', helps: true, say: 'A film clip came back, and brought its words along.', who: 'Smith and Manzano', url: 'https://doi.org/10.3758/BRM.42.1.292' },
  { year: 2019, pic: 'city', helps: false, say: 'Coloured screens and virtual rooms mostly did nothing.', who: 'Wälti and others', url: 'https://doi.org/10.1371/journal.pone.0214540' },
  { year: 2023, pic: 'library', helps: false, say: 'The same music came back. Hardly any extra words did.', who: 'Vaknin and others', url: 'https://doi.org/10.3389/fpsyg.2023.1199039' },
  { year: 2026, pic: 'aurora', helps: true, say: '33 studies added together. A small yes.', who: 'Symeonidou and others', url: 'https://pubmed.ncbi.nlm.nih.gov/41525397/' },
];
const beam = $('.beam'), tray = $('.tray'), verdict = $('.verdict'), on = { yes: 0, no: 0 };
const tilt = new Spring(0, (x) => { beam.style.setProperty('--tilt', `${x.toFixed(3)}deg`); }, 34, 2.1);
const lean = () => Math.max(-9, Math.min(9, (on.no - on.yes) * 4.6));
let falling = 0;
const drop = (b: HTMLElement, w: Weight): void => {
  if (b.classList.contains('down')) return tell(w);
  const side = w.helps ? 'yes' : 'no', from = b.getBoundingClientRect(), ghost = h('span', { class: 'gap' }); b.classList.add('down'); b.replaceWith(ghost); b.dataset.slot = String(on[side]++); b.classList.add(side); beam.append(b);
  const to = b.getBoundingClientRect(), dx = from.left + from.width / 2 - to.left - to.width / 2, dy = from.top + from.height / 2 - to.top - to.height / 2, k = from.width / to.width;
  falling++; const land = () => { falling--; tilt.v += (w.helps ? -1 : 1) * 34; tilt.to(lean()); navigator.vibrate?.(10); if (on.yes + on.no === WEIGHTS.length && !falling) setTimeout(level, 1500); };
  if (calm()) land(); else b.animate([{ translate: `${dx}px ${dy}px`, scale: k, easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `${dx * 0.35}px ${Math.min(dy, 0) - 150}px`, scale: 1.05, offset: 0.52, easing: 'cubic-bezier(.6,0,.9,.6)' }, { translate: '0 0', scale: 1 }], { duration: 620 }).finished.then(land, land);
  tell(w); b.focus({ preventScroll: true });
};
const tell = (w: Weight): void => swap(verdict, h('p', null, w.say), h('a', { href: w.url, target: '_blank', rel: 'noopener' }, `${w.who}, ${w.year}`));
const level = (): void => { swap(verdict, h('p', { class: 'big' }, 'Three each. Dead level.'), h('p', { class: 'fine' }, 'We picked these six, and a scale is a picture, not maths. The honest answer is that nobody knows about you.')); tray.classList.add('empty'); };
swap(tray, WEIGHTS.map((w) => { const b: HTMLElement = h('button', { type: 'button', class: 'weight', 'aria-label': `Study from ${w.year}`, on: { click: () => { if (!carried) drop(b, w); }, carry: () => drop(b, w) } }, h('img', { src: `places/${w.pic}.webp`, alt: '', draggable: 'false' }), h('b', null, w.year)); return b; }));
// A finger may also carry a study to the scale; which side it lands on is still up to the study.
let carried = false, held: { b: HTMLElement; x: number; y: number; far: boolean } | null = null;
tray.addEventListener('pointerdown', (e: PointerEvent) => { const b = (e.target as Element).closest<HTMLElement>('.weight'); if (b) held = { b, x: e.clientX, y: e.clientY, far: false }; });
addEventListener('pointermove', (e: PointerEvent) => { if (!held) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 8) held.far = true; if (held.far) held.b.style.translate = `${dx}px ${dy}px`; });
addEventListener('pointerup', () => { if (!held) return; const { b, far } = held; held = null; if (!far) return; carried = true; setTimeout(() => { carried = false; }, 0); const r = b.getBoundingClientRect(), up = r.top < tray.getBoundingClientRect().top - 12; b.style.translate = ''; if (up) b.dispatchEvent(new Event('carry')); else if (!calm()) b.animate([{ translate: `${r.left - b.getBoundingClientRect().left}px ${r.top - b.getBoundingClientRect().top}px` }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.3,1.8,.5,1)' }); });
addEventListener('pointercancel', () => { if (held) { held.b.style.translate = ''; held = null; } });
once($('.scale'), 0.6, () => { if (!calm() && !on.yes && !on.no) { tilt.v = 30; tilt.to(0); } });

/** The test itself, as the viewer shows it: three pictures taken while it ran. */
const STEPS = [['look', 'Look at words in little places.'], ['type', 'Type what you remember. A coin brings half the places back.'], ['see', 'See if those places brought their words.']] as const;
let at = 0;
const shots = STEPS.map(([id], i) => h('picture', { class: i ? '' : 'on' }, h('source', { media: '(max-width: 760px)', srcset: `shots/${id}-p.webp` }), h('img', { src: `shots/${id}.webp`, alt: '', draggable: 'false' }))), blink = h('i', { class: 'blink' }), glass = h('div', { class: 'aperture' }, shots, blink), step = $('.step');
const say = () => swap(step, h('p', { class: 'big' }, STEPS[at][1]), h('div', { class: 'marks' }, STEPS.map((_, i) => h('button', { type: 'button', class: i === at ? 'on' : '', 'aria-label': `Picture ${i + 1} of ${STEPS.length}`, on: { click: () => void go(i) } }))));
const go = async (n: number): Promise<void> => {
  at = (n + STEPS.length) % STEPS.length;
  if (!calm()) await blink.animate([{ transform: 'translateY(-101%)' }, { transform: 'translateY(0)' }], { duration: 95, easing: 'ease-in', fill: 'forwards' }).finished;
  shots.forEach((s, i) => s.classList.toggle('on', i === at)); say();
  if (!calm()) blink.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(101%)' }], { duration: 170, delay: 40, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
};
const pull = lever(() => void go(at + 1), 'Next picture'); swap($('.player'), h('div', { class: 'face' }, glass, pull.el)); say();
let x0: number | null = null; glass.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); glass.addEventListener('pointerup', (e) => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 36) void go(at + (d < 0 ? 1 : -1)); else if (Math.abs(d) < 6) pull.pull(); }); glass.addEventListener('pointercancel', () => { x0 = null; });
once($('.player'), 0.7, () => $('.player').classList.add('seen'));
