// Adds one submitted result to the open data and adds everything up again.
//   node tools/collect/collect.ts add      reads the issue text from the BODY variable
//   node tools/collect/collect.ts sum      only adds up
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { evaluate, fromCode, readRecord, type SessionRecord } from '../../packages/engine/src/record.ts';
import { bet } from '../../packages/engine/src/stats/evidence.ts';
import { fitCues } from '../../packages/engine/src/stats/model.ts';

const at = (p: string) => new URL(`../../data/${p}`, import.meta.url), file = process.env.CUELAB_SESSIONS ?? at('sessions.jsonl'), out = process.env.CUELAB_RESULTS ?? at('results.json');
const all: (SessionRecord & { added?: string })[] = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => ({ ...readRecord(JSON.parse(l)), added: JSON.parse(l).added })) : [];
const id = (r: SessionRecord) => `${r.key.person}/${r.key.seed}`;
let said = '';

if (process.argv[2] === 'add') {
  try {
    const rec = await fromCode(process.env.BODY ?? ''), known = new Set(all.map(id)), e = evaluate(rec);
    const visits = all.filter((r) => r.key.person === rec.key.person && r.key.modality === rec.key.modality);
    if (known.has(id(rec))) said = 'This result is already in the data, so nothing changed.';
    else if (visits.some((r) => r.key.index === rec.key.index)) said = 'Another result from the same visit number is already in the data, so this one was not added.';
    else {
      const row = { ...rec, added: new Date().toISOString().slice(0, 10) };
      appendFileSync(file, `${JSON.stringify(row)}\n`); all.push(row);
      said = e.usable ? `Added to the open data, but left out of the totals because ${e.usable}.` : `Added. Words whose cue came back: ${e.counts.cued.got} of ${e.counts.cued.of}. Words whose cue stayed away: ${e.counts.uncued.got} of ${e.counts.uncued.of}. Thank you!`;
    }
  } catch (err) { said = `This could not be added. ${err instanceof Error && err.message.startsWith('Not a Cue Lab') ? err.message : 'The code is damaged.'}`; process.exitCode = 0; }
}

const marked = all.map((r) => ({ r, e: evaluate(r) })), good = marked.filter((m) => !m.e.usable), by: Record<string, unknown> = {};
for (const modality of ['place', 'music', 'smell'] as const) {
  const mine = good.filter((m) => m.r.key.modality === modality); if (!mine.length) continue;
  const sum = (s: 'cued' | 'uncued') => mine.reduce(([g, o], m) => [g + m.e.counts[s].got, o + m.e.counts[s].of], [0, 0]);
  const people = new Set(mine.map((m) => m.r.key.person)).size;
  by[modality] = { sessions: mine.length, people, cued: sum('cued'), uncued: sum('uncued'), bet: +bet(mine.flatMap((m) => m.e.pairs)).toFixed(3), ...(people >= 5 ? (() => { const f = fitCues(mine.flatMap((m) => m.e.cells)); return { power: [f.power.mean, f.power.lo, f.power.hi].map((x) => +x.toFixed(2)) }; })() : {}) };
}
writeFileSync(out, `${JSON.stringify({ sessions: good.length, people: new Set(good.map((m) => m.r.key.person)).size, left: marked.length - good.length, by }, null, 1)}\n`);
console.log(said || `${good.length} sessions counted, ${marked.length - good.length} left out.`);
