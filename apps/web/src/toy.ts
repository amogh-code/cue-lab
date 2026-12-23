import type { PlaceFamily } from '@engine/design/protocol.ts';
import { h, Spring } from './dom.ts';
import { clunk } from './sound.ts';

export interface Lever { el: HTMLElement; /** Plays a pull, as if by hand. */ pull(): void; enabled: boolean; label(text: string): void }

/** A lever with weight: drag it down, or tap it. It fires at the bottom and springs back. */
export function lever(onpull: () => void, label = 'Pull the lever'): Lever {
  const knob = h('span', { class: 'knob' }), el = h('button', { class: 'lever', type: 'button', 'aria-label': label, 'data-solid': true }, h('span', { class: 'slot' }), knob);
  let travel = 120, from: number | null = null, moved = false, fired = false;
  const put = (x: number) => { el.style.setProperty('--pull', x.toFixed(4)); };
  new ResizeObserver(() => el.style.setProperty('--travel', `${el.clientHeight * 0.9 - knob.offsetHeight}px`)).observe(el);
  const s = new Spring(0, put, 260, 13), fire = () => { if (fired) return; fired = true; clunk(); navigator.vibrate?.(12); if (api.enabled) onpull(); };
  const api: Lever = { el, enabled: true, label: (t) => el.setAttribute('aria-label', t), pull: () => { fired = false; s.onrest = null; s.to(1.02); setTimeout(() => { fire(); s.to(0); }, 130); } };
  el.addEventListener('pointerdown', (e) => { from = e.clientY; moved = fired = false; travel = el.clientHeight * 0.56; el.setPointerCapture(e.pointerId); el.classList.add('held'); });
  el.addEventListener('pointermove', (e) => { if (from === null) return; const d = (e.clientY - from) / travel; if (Math.abs(e.clientY - from) > 5) moved = true; const x = Math.max(-0.04, d < 1 ? d : 1 + (d - 1) * 0.08); if (moved) { s.set(Math.min(1.06, x)); if (x > 0.86) fire(); else if (x < 0.4) fired = false; } });
  const up = () => { if (from === null) return; from = null; el.classList.remove('held'); s.to(0); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('click', (e) => { if (moved) { moved = false; return; } api.pull(); });
  return api;
}

const POLAR = (r: number, a: number): string => `${(500 + Math.cos(a) * r).toFixed(1)} ${(500 + Math.sin(a) * r).toFixed(1)}`;

/** The cardboard reel: a ring of little pictures that turns one step per pull. */
export function reel(places: readonly PlaceFamily[]): { el: HTMLElement; turn(steps: number): void; at: number } {
  const n = places.length, step = (Math.PI * 2) / n, g = h('svg:g', { class: 'spin' });
  const id = `r${Math.random().toString(36).slice(2, 7)}`;
  g.append(h('svg:circle', { cx: 500, cy: 500, r: 492, class: 'card' }), h('svg:circle', { cx: 500, cy: 500, r: 474, class: 'line' }), h('svg:circle', { cx: 500, cy: 500, r: 268, class: 'line' }));
  places.forEach((p, i) => {
    const a = i * step - Math.PI / 2, deg = (i * 360) / n;
    g.append(h('svg:g', { transform: `rotate(${deg} 500 500)` },
      h('svg:clipPath', { id: `${id}${i}` }, h('svg:rect', { x: 436, y: 44, width: 128, height: 96, rx: 14 })),
      h('svg:rect', { x: 430, y: 38, width: 140, height: 108, rx: 18, class: 'hole' }),
      h('svg:image', { href: `places/${p}.webp`, x: 422, y: 44, width: 156, height: 97, preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#${id}${i})` })));
    g.append(h('svg:path', { d: `M${POLAR(476, a + step / 2)}L${POLAR(488, a + step / 2)}`, class: 'tick' }));
    g.append(h('svg:rect', { x: 490, y: 212, width: 20, height: 42, rx: 6, class: 'notch', transform: `rotate(${deg} 500 500)` }));
  });
  g.append(h('svg:circle', { cx: 500, cy: 500, r: 38, class: 'hub' }));
  const el = h('svg:svg', { viewBox: '0 0 1000 1000', class: 'reel', 'aria-hidden': 'true' }, g), s = new Spring(0, (x) => { el.style.transform = `rotate(${x}deg)`; }, 120, 11);
  const api = { el, at: 0, turn(steps: number) { api.at += steps; s.to((-api.at * 360) / n); } };
  return api;
}

/** A row of windows: lit for each word that came back, dark for the rest. */
export const pips = (got: number, of: number, tone = ''): HTMLElement => h('span', { class: `pips ${tone}`, role: 'img', 'aria-label': `${got} of ${of}` }, Array.from({ length: of }, (_, i) => h('i', { class: i < got ? 'on' : '', style: `--i:${i}` })));
