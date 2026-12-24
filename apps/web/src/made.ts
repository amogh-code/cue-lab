import real from '../../../data/vaknin-2023-curves.json' with { type: 'json' };
import { PlaceView } from '@engine/cues/place/view.ts';
import { loadFor, planSession } from '@engine/design/plan.ts';
import type { PlaceFamily } from '@engine/design/protocol.ts';
import { editDistance } from '@engine/score/distance.ts';
import { match, normalise } from '@engine/score/recall.ts';
import { calm, h, Spring, swap } from './dom.ts';
import { PLACE_NAMES } from './names.ts';
import { once, watch } from './shell.ts';
import { reel } from './toy.ts';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;

/** The hero: a place drawn live, stopped at any step between bare shapes and the finished picture. */
function drawing(): void {
  const box = $('.draw'), canvas = $<HTMLCanvasElement>('.draw-live'), rail = $<HTMLInputElement>('.rail input'), count = $('.draw-count'), more = $<HTMLButtonElement>('.draw-new');
  const TOUR: PlaceFamily[] = ['ghats', 'harbour', 'orchard', 'city', 'mars', 'library', 'terraces', 'pines', 'rooftops', 'reef'];
  let view: PlaceView | null = null, seen = true, run = 0, at = 0, last = 0, frames = 0, sum = 0; const t0 = performance.now(), look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  try { view = new PlaceView(canvas); view.sharpness = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 1.75); } catch { box.classList.add('stuck'); swap(count, 'This browser can’t draw 3D, so here is a picture of the four steps.'); return; }
  const v = view;
  const draw = (now: number): void => {
    v.resize(); look.x += (aim.x - look.x) * 0.07; look.y += (aim.y - look.y) * 0.07; const x = Math.max(0, Math.min(3, wipe.x)), step = Math.min(2, Math.floor(x)), t = (now - t0) / 1000 + 4;
    v.wipe(t, look, calm(), (2 - step) as 0 | 1 | 2, (3 - step) as 1 | 2 | 3, x - step);
  };
  // Fewer pixels until it keeps up with the screen, as in the tool.
  const pace = (dt: number): void => { if (dt > 900 || !last) return; sum += dt; if (++frames < 6 || (sum < 420 && frames < 30)) return; const mean = sum / frames; frames = sum = 0; if (mean > 18.5 && v.sharpness > 0.55) v.sharpness = Math.max(0.55, v.sharpness * (mean > 40 ? 0.6 : 0.8)); };
  const tick = (now: number): void => { run = 0; if (!seen || document.hidden) return; draw(now); pace(now - last); last = now; if (!calm()) go(); };
  const go = (): void => { if (!run && seen && !document.hidden) run = requestAnimationFrame(tick); };
  const wipe = new Spring(0, (x) => { box.style.setProperty('--edge', String(x >= 2.995 || x <= 0.005 ? -1 : x % 1)); go(); }, 130, 17);
  const show = (family: PlaceFamily, seed: string): void => { const s = performance.now(); v.show(family, seed); v.keepOnly([`${family} ${seed}`]); const ms = performance.now() - s; box.classList.add('live'); swap(count, `${PLACE_NAMES[family]}: ${Math.round(v.triangles).toLocaleString('en')} triangles in ${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms.`); go(); };
  try { show('ghats', 'still'); } catch { box.classList.add('stuck'); return; }
  const set = (x: number): void => { rail.style.setProperty('--at', String(x / 3)); wipe.to(x); };
  let touched = false; rail.addEventListener('input', () => { touched = true; set(+rail.value); });
  more.addEventListener('click', () => { touched = true; at = (at + 1) % TOUR.length; show(TOUR[at], String(Math.floor(Math.random() * 1e6))); if (+rail.value > 2.2) { wipe.set(0); } rail.value = '3'; set(3); });
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { aim.x = (e.clientX / innerWidth - 0.5) * 0.4; aim.y = -(e.clientY / innerHeight - 0.5) * 0.25; } });
  watch(box, (s) => { seen = s; go(); }); document.addEventListener('visibilitychange', go);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); seen = false; box.classList.add('stuck'); });
  // It starts half built, so the first look already asks to be finished.
  const start = 0.55; rail.value = String(start); set(start); if (!calm()) setTimeout(() => { if (!touched) { rail.value = '1.5'; set(1.5); } }, 1800);
}
drawing();

/** The viewer, layer by layer. */
{
  const pull = $<HTMLInputElement>('.blow-pull'), blow = $('.blow'); $('.ply-reel').append(reel(['reef', 'city', 'library', 'mars', 'harbour', 'orchard', 'pines', 'dunes']).el);
  const s = new Spring(0, (x) => blow.style.setProperty('--open', x.toFixed(4)), 90, 11), set = (x: number) => { pull.value = String(x); pull.style.setProperty('--at', String(x)); s.to(x); };
  pull.addEventListener('input', () => set(+pull.value)); $('.iso').addEventListener('click', () => set(+pull.value > 0.5 ? 0 : 1)); once(blow, 0.55, () => { if (+pull.value === 0) setTimeout(() => set(1), 350); });
}

/** The same dealer the tool uses, run on whatever is typed. */
{
  const field = $<HTMLInputElement>('#seed'), hand = $('.hand'), dots = $('.seal-dots'), say = $('.seal-say');
  const deal = (): void => {
    const seed = field.value.trim() || ' ', s = performance.now(), nth = [0, 1].find((n) => loadFor(seed, 'place', n) === 4)!, plan = planSession({ person: seed, index: 0, modality: 'place', nth, seed }), ms = performance.now() - s, round = plan.rounds.find((r) => r.kind === 'cue')!;
    swap(hand, [0, 2].map((p) => h('div', { class: 'duo' }, [p, p + 1].map((g) => { const back = round.cued.includes(g), family = round.cues[g]!.family as PlaceFamily; return h('figure', { class: back ? 'lit' : 'dark' }, h('img', { src: `places/${family}.webp`, alt: '', width: 640, height: 400 }), h('figcaption', null, round.groups[g].map((w) => h('span', null, w))), h('b', null, back ? 'comes back' : 'stays away')); }), h('i', { class: 'toss', 'aria-hidden': 'true' }))));
    swap(dots, [...plan.seal.slice(0, 24).matchAll(/../g)].map(([x]) => h('i', { style: `background:hsl(${(parseInt(x, 16) * 360) / 256} 68% ${46 + (parseInt(x, 16) % 5) * 6}%)` }))); swap(say, h('code', null, plan.seal.slice(0, 12)), ` dealt in ${ms.toFixed(1)} ms`);
  };
  field.addEventListener('input', deal); $('.seed').addEventListener('submit', (e) => { e.preventDefault(); field.blur(); }); deal(); setTimeout(deal, 400);
}

/** The marker, on one word. */
{
  const box = $<HTMLInputElement>('.spell-box'), say = $('.spell-say'), word = 'biscuit', NUMBERS = ['No', 'One', 'Two', 'Three'];
  const judge = (): void => {
    const t = normalise(box.value); say.className = 'spell-say'; if (!t) return void swap(say, 'Go on, get it wrong.');
    const ok = match(t, [word]) === word, off = editDistance(t, word, 9); say.classList.add(ok ? 'yes' : 'no');
    swap(say, h('b', null, ok ? 'Counts' : 'Doesn’t count'), t === word ? 'That is just right.' : ok ? (t === 'biscuits' ? 'One or many, it is the same thing.' : `${NUMBERS[off] ?? off} ${off === 1 ? 'slip' : 'slips'}. Clear enough.`) : off <= 4 && t.length > 3 ? `Too close to something else, or too far from ${word}.` : `Too far from ${word}.`);
  };
  box.addEventListener('input', judge); judge();
  swap($('.spell-ideas'), ['biskit', 'bisciut', 'bscit', 'basket'].map((t) => h('button', { type: 'button', class: 'btn', on: { click: () => { box.value = t; judge(); if (!calm()) say.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], 260); } } }, t)));
}

/** Real lists against made-up ones. Dots are people, the line is the engine. */
{
  const W = 640, H = 300, L = 60, B = 250, T = 18;
  const VIEWS = [
    { tab: 'Which words come back', x: ['first words', 'last words'], real: real.real.pos, made: real.model.pos, top: 0.6, say: 'Right at both ends, too smooth in between. Real people are bumpier.' },
    { tab: 'Where people start', x: ['first words', 'last words'], real: real.real.start, made: real.model.start, top: 0.4, say: 'Most start with the first word or the last few. So does the engine.' },
    { tab: 'What comes to mind next', x: ['5 words back', '5 words on'], real: real.real.jump, made: real.model.jump, top: 0.32, say: 'One word brings back its neighbour, most of all the next one.', gap: 5 },
  ];
  const out = $('.plot-draw'), cap = $('.plot figcaption'), tabs = $('.plot-tabs');
  const show = (n: number): void => {
    const v = VIEWS[n], X = (i: number) => L + 14 + (i * (W - L - 34)) / (v.real.length - 1), Y = (p: number) => B - (p / v.top) * (B - T), kept = v.made.map((p, i) => [X(i), Y(p), i] as const).filter(([, , i]) => i !== v.gap), path = kept.map(([x, y, i], k) => `${k === 0 || (v.gap !== undefined && i === v.gap + 1) ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    const tip = h('svg:g', { class: 'tip', opacity: 0 }), svg = h('svg:svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${v.tab}. ${v.say}` },
      [0, 0.5, 1].map((k) => [h('svg:path', { class: 'grid', d: `M${L} ${Y(v.top * k)}H${W - 8}` }), h('svg:text', { class: 'tick', x: L - 8, y: Y(v.top * k) + 5, 'text-anchor': 'end' }, `${Math.round(v.top * k * 100)}%`)]),
      h('svg:path', { class: 'made', d: path }), v.real.map((p, i) => i !== v.gap && h('svg:circle', { class: 'real', cx: X(i), cy: Y(p), r: 6.5 })),
      h('svg:text', { class: 'tick', x: X(0) - 8, y: H - 18 }, v.x[0]), h('svg:text', { class: 'tick', x: X(v.real.length - 1) + 8, y: H - 18, 'text-anchor': 'end' }, v.x[1]), v.gap !== undefined && h('svg:text', { class: 'tick', x: X(v.gap), y: H - 18, 'text-anchor': 'middle' }, 'this word'), tip);
    const point = (e: PointerEvent) => { const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W; let i = 0; v.real.forEach((_, k) => { if (k !== v.gap && Math.abs(X(k) - x) < Math.abs(X(i) - x)) i = k; }); const w = 168, tx = Math.max(L, Math.min(W - w - 6, X(i) - w / 2)); swap(tip, h('svg:path', { class: 'cross', d: `M${X(i)} ${T}V${B}` }), h('svg:rect', { x: tx, y: 2, width: w, height: 52, rx: 12 }), h('svg:text', { x: tx + 14, y: 23 }, `real people ${(v.real[i] * 100).toFixed(1)}%`), h('svg:text', { x: tx + 14, y: 43 }, `engine ${(v.made[i] * 100).toFixed(1)}%`)); tip.setAttribute('opacity', '1'); };
    svg.addEventListener('pointermove', point as EventListener); svg.addEventListener('pointerdown', point as EventListener); svg.addEventListener('pointerleave', (e) => { if ((e as PointerEvent).pointerType === 'mouse') tip.setAttribute('opacity', '0'); }); // a finger lifts, but the numbers stay
    swap(out, svg, h('p', { class: 'key' }, h('span', { class: 'k-real' }, 'real people'), h('span', { class: 'k-made' }, 'our engine'))); swap(cap, v.say);
  };
  swap(tabs, VIEWS.map((v, i) => h('button', { type: 'button', on: { click: () => show(i) } }, v.tab))); show(0);
}
if (location.hash === '#sources') document.querySelector<HTMLDetailsElement>('#sources details')!.open = true;
