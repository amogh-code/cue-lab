import { h, swap } from './dom.ts';

interface Pool { sessions: number; people: number; left: number; by: Record<string, { sessions: number; cued: [number, number]; uncued: [number, number]; bet: number; power?: [number, number, number] }> }
const DATA = 'https://raw.githubusercontent.com/amogh-code/cue-lab/main/data/results.json';

/** What everybody's visits add up to. Shows nothing but real results. */
export function results(openTest: () => void): HTMLElement {
  const out = h('div', { class: 'score' }), digits = (n: number) => h('div', { class: 'odo', role: 'img', 'aria-label': `${n} visits so far` }, String(n).padStart(4, '0').split('').map((d) => h('span', null, d)));
  const take = (n: number) => h('button', { type: 'button', class: 'btn main', on: { click: openTest } }, n ? 'Add yours' : 'Be the first');
  const draw = (p: Pool) => {
    const n = p.sessions, names: Record<string, string> = { place: 'Places', music: 'Tunes', smell: 'Smells' };
    swap(out, digits(n), h('p', { class: 'lead' }, n ? `real ${n === 1 ? 'visit' : 'visits'} counted so far.` : 'visits so far. The first one could be yours.'),
      n > 0 && h('div', { class: 'rows' }, Object.entries(p.by).filter(([, v]) => v.sessions).flatMap(([k, v]) => [['back', v.cued], ['away', v.uncued]].map(([t, c]) => { const [got, of] = c as [number, number], x = (got / of) * 100; return h('div', { class: 'row' }, h('span', null, `${names[k]} ${t}`), h('span', { class: `long ${t}` }, h('i', { style: `width:${x}%` })), h('b', null, Math.round(x))); }))), take(n));
  };
  const load = (): void => {
    swap(out, h('div', { class: 'odo wait', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => h('span', null, '–'))), h('p', { class: 'lead', role: 'status' }, 'Counting the visits'));
    fetch(DATA, { cache: 'no-cache', signal: AbortSignal.timeout(9000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((p: Pool) => draw(p)).catch(() => swap(out, h('p', { class: 'lead', role: 'status' }, 'The scoreboard did not load. It lives on GitHub, so this needs the internet.'), h('div', { class: 'two' }, h('button', { type: 'button', class: 'btn', on: { click: load } }, 'Try again'), take(1))));
  };
  load(); return h('section', { class: 'sofar', id: 'results' }, h('h2', null, 'Nobody knows the answer yet.'), out);
}

/** The way to the instruction sheet. */
export const small = (): HTMLElement => h('section', { class: 'folds' }, h('a', { class: 'btn', href: 'made.html' }, 'How it’s made'), h('a', { href: 'https://github.com/amogh-code/cue-lab', target: '_blank', rel: 'noopener' }, 'Code and data'));
