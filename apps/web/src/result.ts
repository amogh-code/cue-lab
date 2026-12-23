import { evaluate, toCode, type SessionRecord, type WordResult } from '@engine/record.ts';
import { bet, flipTest } from '@engine/stats/evidence.ts';
import { h, swap } from './dom.ts';
import { load } from './store.ts';
import { SCENTS } from './test.ts';
import { pips } from './toy.ts';

const REPO = 'https://github.com/amogh-code/cue-lab';
const odds = (p: number): string => (p >= 0.95 ? 'nearly every time' : p > 0.6 ? 'more often than not' : p > 0.4 ? 'about half the time' : `about 1 time in ${Math.round(1 / p)}`);

/** The reveal: which places came back, and which words came back with them. */
export function showResult(view: HTMLElement, rec: SessionRecord, practice: boolean, again: () => void, leave: () => void): void {
  const e = evaluate(rec), { cued, uncued, control, plain } = e.counts, gap = cued.got - uncued.got, it = { place: 'places', music: 'tunes', smell: 'smells' }[rec.key.modality], one = it.slice(0, -1);
  const round = e.rounds.find((r) => r.kind === 'cue')!, plan = e.plan.rounds.find((r) => r.kind === 'cue')!, luck = flipTest(e.pairs);
  const pic = (g: number) => { const c = plan.cues[g]!; return rec.key.modality === 'place' ? h('img', { src: `places/${c.family}.webp`, alt: '' }) : rec.key.modality === 'music' ? h('div', { class: 'disc', style: `--h:${(g * 67) % 360}` }) : h('div', { class: 'swatch', style: `background:${SCENTS[c.family]?.[1]}` }, SCENTS[c.family]?.[0]); };
  const card = (g: number, back: boolean, i: number) => h('figure', { class: back ? 'lit' : 'off', style: `--i:${i}` }, pic(g), h('figcaption', null, round.words.filter((w) => w.group === g).map((w: WordResult) => h('span', { class: w.at === null ? 'miss' : 'got' }, w.text))));
  const all = plan.groups.map((_, g) => g), back = all.filter((g) => plan.cued.includes(g)), dark = all.filter((g) => !plan.cued.includes(g));
  const mine = load().done.map((d) => evaluate(d)).filter((x) => !x.usable), pairs = mine.flatMap((x) => x.pairs);
  const row = (name: string, c: { got: number; of: number }, tone: string) => c.of > 0 && h('div', { class: 'row' }, h('span', null, name), pips(c.got, c.of, tone), h('b', null, c.got));
  const send = h('a', { class: 'btn main', target: '_blank', rel: 'noopener', 'aria-disabled': 'true' }, 'Add mine to the experiment');
  void toCode(rec).then((code) => {
    const body = `Thanks for adding your result. Press the green button below to send it.\n\nWhat you typed will be public, for anyone to use (CC0). Your GitHub username shows on this page, but not in the data.\n\n${code}\n`;
    send.setAttribute('href', `${REPO}/issues/new?title=${encodeURIComponent(`Cue Lab result (${rec.key.modality})`)}&body=${encodeURIComponent(body)}`); send.removeAttribute('aria-disabled');
  });
  swap(view, h('div', { class: 'result' },
    h('h2', null, gap > 0 ? `${gap} more ${gap === 1 ? 'word' : 'words'} where the ${one} came back.` : gap < 0 ? `${-gap} more ${gap === -1 ? 'word' : 'words'} where the ${one} stayed away.` : 'A dead heat.'),
    h('div', { class: 'sides' }, h('div', null, h('h3', null, 'Came back'), h('div', { class: 'cards' }, back.map((g, i) => card(g, true, i)))), h('div', null, h('h3', null, 'Stayed away'), h('div', { class: 'cards' }, dark.map((g, i) => card(g, false, i + back.length))))),
    h('p', { class: 'lead' }, gap === 0 ? 'One visit is only a coin toss or two.' : `Luck alone does this ${odds(gap > 0 ? luck.helps : luck.hurts)}.`),
    h('div', { class: 'rows' }, row('Came back', cued, 'gold'), row('Stayed away', uncued, ''), row(`${it[0].toUpperCase()}${it.slice(1)} at first, none later`, control, ''), row('Nothing at all', plain, '')),
    mine.length > 1 && h('p', { class: 'small' }, `Your ${mine.length} visits together: ${pairs.reduce((s, p) => s + p.cued, 0)} came back with help, ${pairs.reduce((s, p) => s + p.uncued, 0)} without. A fair bet on cues would have turned 1 coin into ${bet(pairs).toFixed(1)}.`),
    e.usable && h('p', { class: 'small' }, `This visit would not count, because ${e.usable}.`), practice && h('p', { class: 'small' }, 'This was a speeded-up check, so it was not saved.'),
    h('div', { class: 'two' }, !practice && !e.usable && send, h('button', { type: 'button', class: 'btn', on: { click: again } }, 'Test again'), h('button', { type: 'button', class: 'btn', on: { click: leave } }, 'Done')),
    h('p', { class: 'small' }, 'Adding it opens GitHub and needs an account there. What you typed becomes public for anyone to use. The coin was sealed as ', h('code', null, e.plan.seal.slice(0, 12)), ` and its seed was `, h('code', null, rec.key.seed), '.')));
  view.scrollTop = 0; view.querySelector<HTMLElement>('.btn')?.focus({ preventScroll: true });
}
