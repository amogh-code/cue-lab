import { calm, h } from './dom.ts';

const root = document.documentElement;
/** The viewer's shutter closes, and the toy opens. */
export const leave = (url: string): void => { try { localStorage.setItem('cue-lab-been', '1'); } catch { /* a private window forgets */ } if (calm()) { location.href = url; return; } root.classList.add('leaving'); setTimeout(() => { location.href = url; }, 175); };
document.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-go]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); leave(a.href); });
addEventListener('pageshow', () => root.classList.remove('leaving'));
const warm = () => { for (const href of ['play.html', 'app.js', 'style.css', 'places/ghats.webp']) document.head.append(h('link', { rel: 'prefetch', href })); };
if ('requestIdleCallback' in window) requestIdleCallback(warm); else setTimeout(warm, 1200);

/** Runs once, the first time enough of something is in view. */
export const once = (el: Element, share: number, then: () => void): void => { const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { eye.disconnect(); then(); } }, { threshold: share }); eye.observe(el); };
/** Runs every time something comes into view or leaves it. */
export const watch = (el: Element, then: (seen: boolean) => void): void => { new IntersectionObserver(([e]) => then(e.isIntersecting)).observe(el); };
