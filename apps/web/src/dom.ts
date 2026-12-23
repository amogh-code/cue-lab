type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { class?: string; style?: string; on?: Record<string, (e: never) => void> };

/** Makes an element. Tags starting with "svg:" are drawn as SVG. */
export function h(tag: string, props?: Props | null, ...kids: Child[]): HTMLElement {
  const el = (tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4)) : document.createElement(tag)) as HTMLElement;
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'on') for (const [name, fn] of Object.entries(v as object)) el.addEventListener(name, fn as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  put(el, ...kids);
  return el;
}
export function put(el: Element, ...kids: Child[]): void {
  for (const k of kids.flat(9) as Child[]) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : String(k));
}
export const swap = (el: Element, ...kids: Child[]): void => { el.replaceChildren(); put(el, ...kids); };

export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sleep = (ms: number, signal?: AbortSignal): Promise<void> => new Promise((ok, no) => {
  if (signal?.aborted) return no(signal.reason);
  const t = setTimeout(() => { signal?.removeEventListener('abort', stop); ok(); }, ms), stop = () => { clearTimeout(t); no(signal!.reason); };
  signal?.addEventListener('abort', stop, { once: true });
});

/** A weight on a spring. Call `to` whenever the target moves. */
export class Spring {
  x: number; v = 0; #to: number; #run = 0; #last = 0; #k: number; #c: number; #put: (x: number) => void; onrest: (() => void) | null = null;
  constructor(x: number, put: (x: number) => void, stiffness = 210, damping = 17) { this.x = this.#to = x; this.#put = put; this.#k = stiffness; this.#c = damping; put(x); }
  to(x: number): void { this.#to = x; if (calm()) { this.set(x); this.onrest?.(); return; } if (!this.#run) { this.#last = performance.now(); this.#run = requestAnimationFrame(this.#step); } }
  set(x: number): void { this.x = this.#to = x; this.v = 0; this.#put(x); }
  #step = (now: number): void => {
    let dt = Math.min(0.05, (now - this.#last) / 1000); this.#last = now;
    for (; dt > 0; dt -= 0.004) { const d = Math.min(dt, 0.004); this.v += (-this.#k * (this.x - this.#to) - this.#c * this.v) * d; this.x += this.v * d; }
    const size = Math.max(1e-6, Math.abs(this.#to), 1);
    if (Math.abs(this.v) < size * 0.004 && Math.abs(this.x - this.#to) < size * 0.001) { this.x = this.#to; this.v = 0; this.#run = 0; this.#put(this.x); this.onrest?.(); return; }
    this.#put(this.x); this.#run = requestAnimationFrame(this.#step);
  };
}
