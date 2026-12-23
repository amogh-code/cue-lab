import people from '../../../data/vaknin-2023-differences.json' with { type: 'json' };
import type { PlaceFamily } from '@engine/design/protocol.ts';
import { h, Spring, swap } from './dom.ts';
import { clunk } from './sound.ts';

interface Study { who: string; back: PlaceFamily; ask: string; a: string; av: number; b: string; bv: number; max: number; unit: string; round?: number; then: string; url: string; dots?: boolean }
/** Every number is printed in the paper that the link opens, except the 63, which is worked out from its average effect. */
const STUDIES: Study[] = [
  { who: 'Godden and Baddeley, 1975', back: 'reef', ask: 'Divers learn 36 words under water. How many come back on the beach?', a: 'Recall under water', av: 11.4, b: 'Recall on the beach', bv: 8.4, max: 18, unit: 'words', round: 1, then: 'The most famous result in the field. When 16 new divers tried it in 2021, the effect did not show up.', url: 'https://doi.org/10.1111/j.2044-8295.1975.tb01468.x' },
  { who: 'Smith and Manzano, 2010', back: 'train', ask: 'Film clips play behind words. Bring one back and recall doubles, at 15 words a clip. What about 1 word a clip?', a: '15 words a clip', av: 2, b: '1 word a clip', bv: 6, max: 10, unit: 'times as many', then: 'More than six times. A cue works best when it belongs to one memory only.', url: 'https://doi.org/10.3758/BRM.42.1.292' },
  { who: 'Wälti, Woolley and Wenderoth, 2019', back: 'city', ask: 'Words sit on a coloured screen. How many of 12 come back on a different colour?', a: 'Same colour', av: 5.1, b: 'Other colour', bv: 5.5, max: 12, unit: 'words', round: 1, then: 'Slightly more on the wrong colour. Seven tries, virtual reality included, mostly found nothing.', url: 'https://doi.org/10.1371/journal.pone.0214540' },
  { who: 'Vaknin and others, 2023', back: 'library', ask: '141 people learn 32 words to music. How many come back with different music?', a: 'Same music', av: 12.5, b: 'Different music', bv: 12.1, max: 32, unit: 'words', round: 1, then: 'Hardly any change. Each dot is one real person: gold did better with the same music.', url: 'https://doi.org/10.3389/fpsyg.2023.1199039', dots: true },
  { who: 'Neumann, Oberhauser and Kornmeier, 2020', back: 'orchard', ask: 'Pupils smell roses as they learn, as they sleep and in the test. How many words do they get wrong?', a: 'No roses', av: 35, b: 'Roses all along', bv: 18, max: 60, unit: 'in 100', then: 'About half the mistakes. But with roses only while learning and in the test, nothing changed.', url: 'https://doi.org/10.1038/s41598-020-57613-7' },
  { who: 'Symeonidou and others, 2026', back: 'aurora', ask: 'All together now: 33 studies, 2,177 people. How many in 100 with the cue beat the middle person without it?', a: 'If cues did nothing', av: 50, b: 'What they found', bv: 63, max: 100, unit: 'people', then: 'A real effect, but a gentle one. (Worked out from their average, g = 0.32.)', url: 'https://pubmed.ncbi.nlm.nih.gov/41525397/' },
];

/** Famous experiments with the last bar missing. You drag it, then see what happened. */
export function studies(): HTMLElement {
  const card = h('div', { class: 'study' }), dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, STUDIES.map(() => h('i')));
  function show(i: number): void {
    const s = STUDIES[i], fmt = (x: number) => (s.round ? x.toFixed(1) : String(Math.round(x))); [...dots.children].forEach((d, k) => { d.className = k === i ? 'now' : k < i ? 'past' : ''; });
    const barA = h('i', { class: 'fill' }), barB = h('i', { class: 'fill mine' }), truth = h('i', { class: 'fill true' }), numB = h('b', null, '?'), grip = h('span', { class: 'grip' }), told = h('div', { class: 'told', 'aria-live': 'polite' });
    let guess = s.max * 0.5, open = false, touched = false;
    const colB = h('div', { class: 'col guess', role: 'slider', tabindex: 0, 'aria-label': `${s.b}: your guess`, 'aria-valuemin': 0, 'aria-valuemax': s.max }, h('div', { class: 'pipe' }, barB, truth, grip), numB, h('span', null, s.b));
    const lag = new Spring(guess, (x) => { const y = `${Math.max(0, Math.min(100, (x / s.max) * 100))}%`; barB.style.height = y; grip.style.bottom = y; }, 320, 20), real = new Spring(0, (x) => { truth.style.height = `${Math.max(0, (x / s.max) * 100)}%`; }, 120, 10);
    const set = (x: number) => { guess = Math.max(0, Math.min(s.max, x)); lag.to(guess); numB.textContent = fmt(guess); colB.setAttribute('aria-valuenow', fmt(guess)); touched = true; go.removeAttribute('disabled'); colB.classList.add('used'); };
    const reveal = () => {
      if (open || !touched) return; open = true; clunk(); colB.classList.add('open'); real.to(s.bv); numB.textContent = fmt(s.bv); const off = Math.abs(guess - s.bv) / s.max;
      swap(told, h('p', { class: 'big' }, off < 0.05 ? 'Spot on.' : off < 0.14 ? 'Close.' : guess > s.bv ? 'Less than you thought.' : 'More than you thought.'), h('p', null, s.then), s.dots && crowdDots(),
        h('div', { class: 'two' }, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.who), i < STUDIES.length - 1 ? h('button', { type: 'button', class: 'btn main', on: { click: () => show(i + 1) } }, 'Next') : h('button', { type: 'button', class: 'btn', on: { click: () => show(0) } }, 'Start over')));
    };
    const go = h('button', { type: 'button', class: 'btn main', disabled: true, on: { click: reveal } }, "That's my guess"), pipe = colB.querySelector('.pipe')!;
    let drag = false; const move = (e: PointerEvent) => { const r = pipe.getBoundingClientRect(); set((1 - (e.clientY - r.top) / r.height) * s.max); };
    colB.addEventListener('pointerdown', (e) => { if (open) return; drag = true; colB.setPointerCapture(e.pointerId); move(e); }); colB.addEventListener('pointermove', (e) => { if (drag && !open) move(e); }); for (const n of ['pointerup', 'pointercancel']) colB.addEventListener(n, () => { drag = false; });
    colB.addEventListener('keydown', (e) => { if (open) return; const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set(guess + d * s.max * 0.03); } if (e.key === 'Enter') reveal(); });
    barA.style.height = `${(s.av / s.max) * 100}%`; told.append(go);
    swap(card, h('img', { class: 'backdrop', src: `places/${s.back}.webp`, alt: '' }), h('h3', null, s.ask), h('div', { class: 'cols' }, h('div', { class: 'col' }, h('div', { class: 'pipe' }, barA), h('b', null, fmt(s.av)), h('span', null, s.a)), colB, h('em', { class: 'unit' }, s.unit)), told);
  }
  const crowdDots = () => { const by = new Map<number, number>(); return h('svg:svg', { viewBox: '0 0 440 190', class: 'crowd', role: 'img', 'aria-label': '72 people did better with the same music, 50 with different music, 19 the same' }, people.people.map((d) => { const k = by.get(d) ?? 0; by.set(d, k + 1); return h('svg:circle', { cx: 220 + d * 18, cy: 172 - k * 8.3, r: 3.9, class: d > 0 ? 'up' : d < 0 ? 'down' : 'flat' }); }), h('svg:text', { x: 6, y: 20 }, 'different better'), h('svg:text', { x: 434, y: 20, 'text-anchor': 'end' }, 'same better')); };
  show(0);
  return h('section', { class: 'studies', id: 'studies' }, h('h2', null, 'Guess what really happened.'), card, dots);
}
