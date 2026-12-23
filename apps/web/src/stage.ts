import { PlaceView } from '@engine/cues/place/view.ts';
import type { PlaceFamily } from '@engine/design/protocol.ts';
import { calm, h } from './dom.ts';

/** The window into the 3D places. There is one, and it moves to wherever it is needed. */
class Stage {
  readonly el = h('div', { class: 'stage', 'aria-hidden': 'true' });
  #canvas = h('canvas', { 'data-busy': true }) as HTMLCanvasElement;
  #still = h('img', { alt: '', class: 'still' }) as HTMLImageElement;
  #shutter = h('div', { class: 'shutter' });
  #view: PlaceView | null = null;
  #dead = false; #run = 0; #seen = true; #look = { x: 0, y: 0 }; #aim = { x: 0, y: 0 }; #drag: [number, number] | null = null; #frames = 0; #sum = 0; #drops = 0; #before = 0; #sharp = 1; #settled = false; #t0 = performance.now(); #last = 0;
  #now = '';

  constructor() {
    this.el.append(this.#still, this.#canvas, this.#shutter);
    this.#canvas.style.opacity = '0';
    new IntersectionObserver(([e]) => { this.#seen = e.isIntersecting; if (this.#seen) this.#go(); }).observe(this.el);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.#go(); });
    this.el.addEventListener('pointerdown', (e) => { this.#drag = [e.clientX, e.clientY]; });
    window.addEventListener('pointermove', (e) => {
      if (this.#drag) { const r = this.el.getBoundingClientRect(); this.#aim.x = Math.max(-1, Math.min(1, this.#aim.x - ((e.clientX - this.#drag[0]) / r.width) * 2)); this.#aim.y = Math.max(-1, Math.min(1, this.#aim.y + ((e.clientY - this.#drag[1]) / r.height) * 1.6)); this.#drag = [e.clientX, e.clientY]; }
      else if (e.pointerType === 'mouse') { this.#aim.x = (e.clientX / innerWidth - 0.5) * 0.5; this.#aim.y = -(e.clientY / innerHeight - 0.5) * 0.35; }
    });
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { this.#drag = null; });
    this.#canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.#view = null; this.#dead = true; this.#canvas.style.opacity = '0'; });
  }

  /** Moves the window into another part of the page. */
  moveTo(host: Element): void { if (this.el.parentElement !== host) { host.prepend(this.el); this.#go(); } }

  get works(): boolean { return !this.#dead; }

  /** Builds a place ahead of time, so that showing it later is instant. */
  prepare(family: PlaceFamily, seed: string): void { try { this.#open()?.prepare(family, seed); } catch { this.#dead = true; } }

  /** Shows a place at once. */
  set(family: PlaceFamily | null, seed = 'still'): void {
    this.#now = family ? `${family} ${seed}` : '';
    this.el.classList.toggle('blank', !family);
    if (!family) return;
    this.#still.src = `places/${family}.webp`;
    const v = this.#open();
    if (!v) return;
    v.show(family, seed); v.keepOnly([this.#now]); this.#t0 = performance.now(); this.#aim = { x: 0, y: 0 };
    this.#canvas.style.opacity = '1'; this.#go();
  }

  /** Shows a place with the blink of a picture viewer's shutter. */
  async show(family: PlaceFamily | null, seed = 'still'): Promise<void> {
    if (calm()) return this.set(family, seed);
    const s = this.#shutter;
    await s.animate([{ transform: 'translateY(-101%)' }, { transform: 'translateY(0)' }], { duration: 95, easing: 'ease-in', fill: 'forwards' }).finished;
    this.set(family, seed); if (family) this.#draw(performance.now());
    s.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(101%)' }], { duration: 170, delay: 40, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  }

  #open(): PlaceView | null {
    if (this.#view || this.#dead) return this.#view;
    try { this.#view = new PlaceView(this.#canvas); this.#view.sharpness = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.6 : 2); } catch { this.#dead = true; }
    return this.#view;
  }
  #go(): void { if (!this.#run && this.#seen && !document.hidden && this.#view && this.#now) this.#run = requestAnimationFrame(this.#tick); }
  #draw(now: number): void { const v = this.#view; if (!v) return; v.resize(); this.#look.x += (this.#aim.x - this.#look.x) * 0.07; this.#look.y += (this.#aim.y - this.#look.y) * 0.07; v.render((now - this.#t0) / 1000 + 4, this.#look, calm()); }
  /** Draws fewer pixels until the picture keeps up with the screen. If that changes nothing (a phone saving power, say), it goes back to sharp. */
  #pace(dt: number): void {
    const v = this.#view; if (!v || this.#settled || dt > 250) return;
    this.#sum += dt; if (++this.#frames < 30) return;
    const mean = this.#sum / this.#frames; this.#frames = this.#sum = 0;
    if (mean < 18.5) { this.#drops = 0; return; }
    if (!this.#drops) { this.#before = mean; this.#sharp = v.sharpness; }
    else if (this.#drops >= 2 && mean > this.#before * 0.9) { v.sharpness = this.#sharp; this.#settled = true; return; }
    if (v.sharpness > 0.55) { v.sharpness = Math.max(0.55, v.sharpness * 0.78); this.#drops++; }
  }
  #tick = (now: number): void => {
    this.#run = 0;
    if (!this.#now || !this.#seen || document.hidden || !this.el.isConnected) return;
    this.#draw(now);
    this.#pace(now - this.#last); this.#last = now;
    if (!calm() || Math.abs(this.#aim.x - this.#look.x) > 0.004) this.#run = requestAnimationFrame(this.#tick); else setTimeout(() => this.#go(), 120);
  };
}
export const stage = new Stage();
