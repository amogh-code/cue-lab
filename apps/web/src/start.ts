import { calm, h, Spring, swap } from './dom.ts';
import { leave, watch } from './shell.ts';
import { dress } from './sleeves.ts';

const root = document.documentElement, $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const phone = matchMedia('(max-width: 760px) and (orientation: portrait)'), windows = [...document.querySelectorAll<HTMLElement>('.arc li')], stops = [...document.querySelectorAll('.stops i')];
try { if (localStorage.getItem('cue-lab-been')) root.classList.add('been'); } catch { /* a private window has no past */ }

/** The reel has weight: it swings in, follows the mouse a little, and on a phone a thumb turns it. */
let step = 0, from = 0, at = 0, touched = false;
const place = (deg: number) => windows.forEach((w, i) => { w.style.transform = `rotate(${(i - from) * step + deg}deg)`; });
const turn = new Spring(calm() ? 0 : 38, place, 70, 10);
const measure = () => { const s = getComputedStyle(root); step = parseFloat(s.getPropertyValue('--step')); from = parseFloat(s.getPropertyValue('--from')); go(phone.matches ? at : 0); };
const go = (n: number) => { at = Math.max(0, Math.min(windows.length - 1, n)); turn.to(-at * step); for (const set of [stops, windows]) set.forEach((s, i) => s.classList.toggle('on', i === at)); };
measure(); addEventListener('resize', measure);

const cover = $('.cover'), arc = $('.arc');
cover.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !phone.matches) turn.to((e.clientX / innerWidth - 0.5) * -2.6); });
let grab: { x: number; y: number; from: number; moved: boolean; speed: number; last: number; t: number } | null = null, drop = false;
arc.addEventListener('pointerdown', (e) => { if (!phone.matches) return; touched = true; grab = { x: e.clientX, y: e.clientY, from: turn.x, moved: false, speed: 0, last: e.clientX, t: performance.now() }; });
addEventListener('pointermove', (e: PointerEvent) => { if (!grab) return; const dx = e.clientX - grab.x; if (Math.abs(dx) > 7) grab.moved = true; if (!grab.moved) return; const now = performance.now(); grab.speed = 0.7 * grab.speed + 0.3 * ((e.clientX - grab.last) / Math.max(1, now - grab.t)); grab.last = e.clientX; grab.t = now; const wide = arc.querySelector('.win')!.clientWidth; let deg = grab.from + (dx / wide) * step * 0.86; const end = -(windows.length - 1) * step; if (deg > 0) deg *= 0.3; if (deg < end) deg = end + (deg - end) * 0.3; turn.set(deg); });
const let_go = () => { if (!grab) return; const g = grab; grab = null; if (!g.moved) return; drop = true; setTimeout(() => { drop = false; }, 60); const n = Math.round(-turn.x / step), flick = Math.abs(g.speed) > 0.35 ? at - Math.sign(g.speed) : n; go(flick); };
addEventListener('pointerup', let_go); addEventListener('pointercancel', let_go);
windows.forEach((w, i) => w.addEventListener('click', (e) => { if (drop) { e.preventDefault(); e.stopPropagation(); } else if (phone.matches && i !== at) { e.preventDefault(); e.stopPropagation(); go(i); } }, true));
if (!calm()) setInterval(() => { if (phone.matches && !touched && !document.hidden && scrollY < 80) go((at + 1) % windows.length); }, 3600);
watch(arc.querySelector('.win')!, (seen) => cover.classList.toggle('off', !seen)); watch($('.go .start'), (seen) => root.classList.toggle('home-go', seen));
dress();

addEventListener('keydown', (e: KeyboardEvent) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const on = document.activeElement; if (e.key === 'Enter' && (!on || on === document.body)) leave('play.html'); if (e.key === 'Escape') leave('play.html#test'); });
/** One famous study, guessed before it is told. */
const picks = $('.picks'), told = $('.told');
picks.addEventListener('click', (e) => {
  const mine = (e.target as Element).closest<HTMLElement>('button'); if (!mine || picks.classList.contains('open')) return;
  picks.classList.add('open'); mine.classList.add('mine');
  for (const b of picks.querySelectorAll<HTMLElement>('button')) { const n = Number(b.dataset.n), num = b.querySelector('b')!, bar = b.querySelector('i')!; b.classList.add(n > 10 ? 'won' : 'lost'); b.setAttribute('aria-disabled', 'true'); new Spring(0, (x) => { num.textContent = Math.max(0, x).toFixed(1); bar.style.transform = `scaleX(${Math.max(0, x) / 18})`; }, 60, 9).to(n); }
  swap(told, h('p', { class: 'big' }, 'The sea won, in 1975.'), h('p', null, 'It is the most famous cue study there is. When new divers tried it in 2021, the difference did not show up.'));
  setTimeout(() => told.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), 500);
});
