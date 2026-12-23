import { h, swap } from './dom.ts';
import { forget } from './store.ts';

interface Pool { sessions: number; people: number; left: number; by: Record<string, { sessions: number; cued: [number, number]; uncued: [number, number]; bet: number; power?: [number, number, number] }> }
const DATA = 'https://raw.githubusercontent.com/amogh-code/cue-lab/main/data/results.json';

/** What everybody's visits add up to. Shows nothing but real results. */
export function results(openTest: () => void): HTMLElement {
  const out = h('div', { class: 'score' }), digits = (n: number) => h('div', { class: 'odo', role: 'img', 'aria-label': `${n} visits so far` }, String(n).padStart(4, '0').split('').map((d) => h('span', null, d)));
  const draw = (p: Pool | null) => {
    const n = p?.sessions ?? 0, names: Record<string, string> = { place: 'Places', music: 'Tunes', smell: 'Smells' };
    swap(out, digits(n), h('p', { class: 'lead' }, p === null ? 'The scoreboard could not be reached just now.' : n ? `real ${n === 1 ? 'visit' : 'visits'} counted so far.` : 'visits so far. The first one could be yours.'),
      n > 0 && h('div', { class: 'rows' }, Object.entries(p!.by).filter(([, v]) => v.sessions).flatMap(([k, v]) => [['back', v.cued], ['away', v.uncued]].map(([t, c]) => { const [got, of] = c as [number, number], x = (got / of) * 100; return h('div', { class: 'row' }, h('span', null, `${names[k]} ${t}`), h('span', { class: `long ${t}` }, h('i', { style: `width:${x}%` })), h('b', null, Math.round(x))); }))),
      h('button', { type: 'button', class: 'btn main', on: { click: openTest } }, n ? 'Add yours' : 'Be the first'));
  };
  draw({ sessions: 0, people: 0, left: 0, by: {} });
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); fetch(DATA, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((p: Pool) => draw(p)).catch(() => draw(null)); }, { rootMargin: '300px' }).observe(out);
  return h('section', { class: 'sofar', id: 'results' }, h('h2', null, 'Nobody knows the answer yet.'), out);
}

const a = (text: string, url: string) => h('a', { href: url, target: '_blank', rel: 'noopener' }, text), fold = (title: string, ...body: Parameters<typeof h>[2][]) => h('details', null, h('summary', null, title), h('div', null, ...body)), p = (...x: Parameters<typeof h>[2][]) => h('p', null, ...x);

export function small(): HTMLElement {
  return h('section', { class: 'folds' },
    fold('How the test works', p('You see 48 words in three rounds of 16. In one round the cues you studied with come back for half the words, chosen by coin tosses. In another they never come back. In the third there are none. The main result is simple: words whose cue came back, minus words whose cue stayed away.'), p('The coin tosses are fixed before you start and sealed with a fingerprint, so neither you nor the page can change them. Marking forgives typos and never looks at which words had help.'), p('Results are added up with a bet that can be checked at any time without fooling yourself, and with a model that lets people differ. The full plan was written down before anyone took part: ', a('read it here', 'https://github.com/amogh-code/cue-lab/blob/main/docs/METHOD.md'), '.')),
    fold("What it can't tell you", p('One visit is a noisy hint about you, not a measurement. People choose to come here, so they are not a fair sample of anyone. Pictures on a screen are not real places. A smell session depends on your kitchen and your nose, and the page has to trust you to sniff on time.'), p('The made-up mind in the middle of the page is a sketch that matches real recall in some ways and misses others. How strongly its words stick to places is yours to set; no study has pinned that down.')),
    fold('Where the facts come from', h('ul', null, [['Godden and Baddeley, 1975, the divers', 'https://doi.org/10.1111/j.2044-8295.1975.tb01468.x'], ['Murre, 2021, the divers again', 'https://doi.org/10.1098/rsos.200724'], ['Smith and Vela, 2001, 93 results together', 'https://doi.org/10.3758/BF03196157'], ['Smith and Manzano, 2010, film scenes', 'https://doi.org/10.3758/BRM.42.1.292'], ['Wälti and others, 2019, colours and virtual rooms', 'https://doi.org/10.1371/journal.pone.0214540'], ['Neumann and others, 2020, roses', 'https://doi.org/10.1038/s41598-020-57613-7'], ['Vaknin and others, 2023, music, with open data', 'https://doi.org/10.3389/fpsyg.2023.1199039'], ['Symeonidou and others, 2026, 33 studies together', 'https://pubmed.ncbi.nlm.nih.gov/41525397/'], ['Howard and Kahana, 2002, the idea behind the made-up mind', 'https://doi.org/10.1006/jmps.2001.1388']].map(([t, u]) => h('li', null, a(t, u))))),
    fold('Your privacy and safety', p('Everything stays in this browser unless you press "Add mine to the experiment". That opens GitHub, where what you typed, your scores and a random visitor number become public under your GitHub name. There are no cookies, no trackers and no server.'), p('This is a hobby project for adults. No ethics board has reviewed it. For smells, use only food or soap, and skip that one if you have asthma, an allergy or migraines set off by scent. Stop whenever you like.'), h('p', null, h('button', { type: 'button', class: 'btn', on: { click: (e: Event) => { forget(); (e.target as HTMLElement).textContent = 'Erased'; } } }, 'Erase my visits from this browser'))),
    p(a('Code, data and method on GitHub', 'https://github.com/amogh-code/cue-lab')));
}
