import { Rng } from '@engine/core/rng.ts';
import { PLACES, type PlaceFamily } from '@engine/design/protocol.ts';
import { crowd, remember } from '@engine/mind/mind.ts';
import { sessionWords } from '@engine/words/lists.ts';
import { calm, h, Spring } from './dom.ts';

interface Ball { x: number; y: number; vx: number; vy: number; r: number; text?: string; place?: number; img?: HTMLImageElement; glow: number; aim: number; w: number }
const WORDS = 16;

/** A mind you can pull on: words hang from places by springs, and light up when their place is tugged. */
export function mindlab(): HTMLElement {
  const canvas = h('canvas', { class: 'mindmap', tabindex: 0, role: 'img', 'aria-label': 'Words tied to places by springs. Drag a place and the words tied to it light up. Arrow keys pull each place in turn.' }) as HTMLCanvasElement, g = canvas.getContext('2d')!;
  let load = 4, stick = 0.8, balls: Ball[] = [], places: Ball[] = [], held: Ball | null = null, px = 0, py = 0, W = 0, H = 0, run = 0, seen = false, turn = 0; const rng = new Rng('mind'), dpr = Math.min(2, devicePixelRatio || 1);
  const words = sessionWords('the-mind', 0).slice(0, WORDS).map((w) => w.text), art: PlaceFamily[] = rng.shuffle(PLACES), pics = new Map<string, HTMLImageElement>();
  const groups = () => words.map((_, i) => Math.floor(i / load));

  function build(): void {
    const n = WORDS / load, small = W < 700; held = null;
    places = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2 - 0.3, img = pics.get(art[i]) ?? new Image(); if (!img.src) { img.src = `places/${art[i]}.webp`; pics.set(art[i], img); } return { x: W / 2 + Math.cos(a) * W * 0.3, y: H / 2 + Math.sin(a) * H * 0.3, vx: 0, vy: 0, r: (small ? 30 : 50) + load * (small ? 1.6 : 3.4), img, glow: 0, aim: 0, w: 0 }; });
    balls = words.map((text, i) => { const p = places[Math.floor(i / load)]; g.font = `600 ${small ? 14 : 19}px Jost`; return { x: p.x + rng.range(-60, 60), y: p.y + rng.range(-60, 60), vx: 0, vy: 0, r: small ? 17 : 24, w: g.measureText(text).width / 2 + (small ? 9 : 14), text, place: Math.floor(i / load), glow: 0, aim: 0 }; });
    go();
  }
  /** What the fitted model expects to come back early when one place returns. */
  function tug(p: Ball): void {
    const at = places.indexOf(p), hits = new Float64Array(WORDS), r = new Rng('tug', at, load, Math.round(stick * 20)), N = 220;
    for (let i = 0; i < N; i++) for (const w of remember({ groups: groups(), back: [at], stick }, r).slice(0, Math.max(3, load))) hits[w]++;
    const lo = Math.min(...hits), hi = Math.max(...hits, lo + 1); balls.forEach((b, i) => { b.aim = ((hits[i] - lo) / (hi - lo)) ** 1.4 * Math.min(1, 0.45 + stick * 0.7); }); p.aim = 1; go();
  }
  const letGo = () => { held = null; for (const b of [...balls, ...places]) b.aim = 0; canvas.style.cursor = ''; };

  function step(): void {
    const all = [...places, ...balls], tight = 0.012 + stick * 0.03, small = W < 700, rest = small ? 62 : 138;
    for (const b of balls) { const p = places[b.place!], dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, f = (d - rest - load * (small ? 2 : 5)) * tight; b.vx += (dx / d) * f; b.vy += (dy / d) * f; if (p !== held) { p.vx -= (dx / d) * f * 0.12; p.vy -= (dy / d) * f * 0.12; } }
    for (let i = 1; i < balls.length; i++) { const a = balls[i - 1], b = balls[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - 90) * 0.0016; a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f; }
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j], ax = Math.max(a.r, a.w), bx = Math.max(b.r, b.w), dx = (a.x - b.x) / ((ax + bx) * 1.06), dy = (a.y - b.y) / ((a.r + b.r) * 1.12), d = Math.hypot(dx, dy) || 0.01; if (d < 1) { const f = (1 - d) * 3.2; const m = (k: Ball, s: number) => { if (k !== held) { k.vx += (dx / d) * f * s; k.vy += (dy / d) * f * s; } }; m(a, b.r > a.r ? 1.4 : 0.6); m(b, a.r > b.r ? -1.4 : -0.6); } }
    places.forEach((p, i) => { const n = places.length, a = (i / n) * Math.PI * 2 - Math.PI / 2 - 0.3 + (n === 2 ? 1.4 : 0); p.vx += (W / 2 + Math.cos(a) * W * (small ? 0.27 : 0.31) - p.x) * 0.0032; p.vy += (H / 2 + Math.sin(a) * H * (n === 2 ? 0.2 : 0.31) - p.y) * 0.0032; });
    for (const b of all) { if (b === held) { const ox = b.x, oy = b.y; b.x += (px - b.x) * 0.22; b.y += (py - b.y) * 0.22; b.vx = (b.x - ox) * 0.6; b.vy = (b.y - oy) * 0.6; } else { b.vx *= 0.9; b.vy *= 0.9; b.x += b.vx; b.y += b.vy; } const mx = Math.max(b.r, b.w) + 6; b.x = Math.max(mx, Math.min(W - mx, b.x)); b.y = Math.max(b.r + 6, Math.min(H - b.r - 6, b.y)); b.glow += (b.aim - b.glow) * (b.aim > b.glow ? 0.12 : 0.03); }
  }
  function draw(): void {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round';
    g.strokeStyle = '#4fcbc322'; g.lineWidth = 2; g.setLineDash([2, 9]); g.beginPath(); balls.forEach((b, i) => (i ? g.lineTo(b.x, b.y) : g.moveTo(b.x, b.y))); g.stroke(); g.setLineDash([]);
    for (const b of balls) { const p = places[b.place!], dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, turns = 11, amp = Math.max(1.5, 9 - d * 0.03); g.strokeStyle = b.glow > 0.05 ? `rgba(255,209,59,${0.35 + b.glow * 0.65})` : '#4fcbc3aa'; g.lineWidth = 1.4 + stick * 1.6; g.beginPath(); g.moveTo(p.x, p.y); for (let i = 1; i < turns * 2; i++) { const t = i / (turns * 2), s = i % 2 ? amp : -amp; g.lineTo(p.x + dx * t + nx * s, p.y + dy * t + ny * s); } g.lineTo(b.x, b.y); g.stroke(); }
    for (const p of places) { g.save(); if (p.glow > 0.02) { g.shadowColor = '#ffd13b'; g.shadowBlur = 60 * p.glow * dpr; } g.fillStyle = p.glow > 0.3 ? '#ffd13b' : '#fff4dc'; g.beginPath(); g.arc(p.x, p.y, p.r + 7, 0, 7); g.fill(); g.restore(); g.save(); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.clip(); if (p.img!.complete && p.img!.naturalWidth) g.drawImage(p.img!, p.x - p.r * 1.65, p.y - p.r * 1.03, p.r * 3.3, p.r * 2.06); g.restore(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const b of balls) { const k = b.glow; g.save(); if (k > 0.08) { g.shadowColor = '#ffd13b'; g.shadowBlur = 44 * k * dpr; } const s = 1 + k * 0.22; g.translate(b.x, b.y); g.scale(s, s); g.fillStyle = `rgb(${13 + 242 * k} ${74 + 135 * k} ${75 - 16 * k})`; g.beginPath(); g.roundRect(-b.w, -b.r * 0.72, b.w * 2, b.r * 1.44, b.r); g.fill(); g.restore(); g.save(); g.translate(b.x, b.y); g.scale(s, s); g.fillStyle = k > 0.42 ? '#04292b' : '#e6f7f4'; g.font = `600 ${W < 700 ? 14 : 19}px Jost, sans-serif`; g.fillText(b.text!, 0, 1); g.restore(); }
  }
  const tick = () => { run = 0; step(); if (calm()) for (let i = 0; i < 30; i++) step(); draw(); if (seen) run = requestAnimationFrame(tick); };
  const go = () => { if (!run && seen) run = requestAnimationFrame(tick); };
  const size = () => { const r = canvas.getBoundingClientRect(); if (!r.width || (Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 2)) return; W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr; build(); };
  new ResizeObserver(size).observe(canvas); void document.fonts?.ready.then(() => { W = 0; size(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(canvas);
  const where = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; }, over = () => places.find((p) => Math.hypot(p.x - px, p.y - py) < p.r + 14) ?? null;
  canvas.addEventListener('pointerdown', (e) => { where(e); held = over(); const b = held ? null : balls.find((q) => Math.abs(q.x - px) < q.w && Math.abs(q.y - py) < q.r); if (b) held = places[b.place!]; if (!held) return; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; tug(held); });
  canvas.addEventListener('pointermove', (e) => { where(e); if (!held) canvas.style.cursor = over() ? 'grab' : ''; }); canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);
  canvas.addEventListener('touchstart', (e) => { const r = canvas.getBoundingClientRect(), t = e.touches[0]; px = t.clientX - r.left; py = t.clientY - r.top; if (over()) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('keydown', (e) => { if (!e.key.startsWith('Arrow')) return; e.preventDefault(); letGo(); turn = (turn + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? places.length - 1 : 1)) % places.length; const p = places[turn]; p.vx += 22; p.vy -= 16; tug(p); setTimeout(letGo, 1600); });

  // 100 imagined people
  const tube = (cls: string, name: string) => { const fill = h('i'), num = h('b', null, '–'), el = h('div', { class: `tube ${cls}` }, num, h('div', { class: 'glasstube' }, fill), h('span', null, name)), s = new Spring(0, (x) => { fill.style.height = `${Math.max(0, x)}%`; }, 90, 9); return { el, set: (x: number) => { s.to(x); num.textContent = String(Math.round(x)); }, clear: () => { s.to(0); num.textContent = '–'; } }; };
  const lit = tube('lit', 'place came back'), dim = tube('', 'place stayed away'); let trial = 0;
  const slider = h('input', { type: 'range', min: 0, max: 2, step: 0.02, value: stick, 'aria-label': 'How tightly words stick to their place', class: 'slide', on: { input: () => { stick = +(slider as HTMLInputElement).value; lit.clear(); dim.clear(); go(); } } });
  const loads = h('div', { class: 'seg', role: 'group', 'aria-label': 'Words in each place' }, [2, 4, 8].map((n) => h('button', { type: 'button', 'aria-pressed': String(n === load), on: { click: (e: Event) => { load = n; loads.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); lit.clear(); dim.clear(); build(); } } }, n)));
  return h('section', { class: 'mind', id: 'mind' }, h('h2', null, 'Pull a place. Watch its words.'), canvas,
    h('div', { class: 'knobs' }, h('label', { class: 'knobset' }, h('span', null, 'Faint, like background music'), slider, h('span', null, 'Vivid, like a film scene')), h('div', { class: 'knobset' }, h('span', null, 'Words per place'), loads), h('button', { type: 'button', class: 'btn main', on: { click: () => { const c = crowd(100, load, stick, `crowd ${trial++}`); lit.set(c.back * 100); dim.set(c.dark * 100); } } }, 'Try it on 100 made-up people')),
    h('div', { class: 'tubes' }, lit.el, dim.el), h('p', { class: 'small' }, 'Words remembered out of 100. This mind was tuned on 282 lists recalled by 141 real people.'));
}
