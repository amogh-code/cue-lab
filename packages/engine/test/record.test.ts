import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planSession, type SessionKey } from '../src/design/plan.ts';
import { evaluate, fromCode, readRecord, toCode, type SessionRecord } from '../src/record.ts';

const key: SessionKey = { person: 'abc123', index: 0, modality: 'place', nth: 0, seed: 'seed-1' };
const make = (over: Partial<SessionRecord> = {}, k: SessionKey = key): SessionRecord => {
  const plan = planSession(k);
  return { v: 1, key: k, typed: plan.rounds.map((r) => r.groups.map((g, i) => ({ text: g[0], at: i * 1000 }))), sums: plan.rounds.map(() => [6, 6]), away: 0, wrote: false, phone: false, ...over };
};

test('a record survives the trip through a link', async () => {
  const rec = make(), code = await toCode(rec);
  assert.ok(code.length < 1500);
  assert.deepEqual(await fromCode(`My result:\n${code}\nthanks`), rec);
});

test('marking counts each word once, under the right heading', () => {
  const plan = planSession(key), cueRound = plan.rounds.findIndex((r) => r.kind === 'cue'), r = plan.rounds[cueRound];
  const typed = plan.rounds.map((_, i) => (i === cueRound ? r.cued.flatMap((g) => r.groups[g]).map((text, j) => ({ text, at: j * 900 })) : [{ text: 'zzzz', at: 5 }]));
  const e = evaluate(make({ typed }));
  assert.deepEqual(e.counts, { cued: { got: 8, of: 8 }, uncued: { got: 0, of: 8 }, control: { got: 0, of: 16 }, plain: { got: 0, of: 16 } });
  assert.ok(e.pairs.every((p) => p.cued === r.load && p.uncued === 0));
  assert.equal(e.usable, null);
});

test('sessions are left out for reasons that never look at the result', () => {
  assert.match(evaluate(make({ wrote: true })).usable!, /written/);
  assert.match(evaluate(make({ away: 9000 })).usable!, /left/);
  assert.match(evaluate(make({ sums: [[6, 6], [6, 2], [6, 6]] })).usable!, /sums/);
});

test('damaged or hostile records are refused', async () => {
  const no = (x: unknown) => assert.throws(() => readRecord(x), /Not a Cue Lab result/);
  no(null); no({ v: 2 }); no({ ...make(), typed: [] }); no({ ...make(), key: { ...key, person: '<script>' } }); no({ ...make(), key: { ...key, index: -1 } }); no({ ...make(), typed: make().typed.map((r) => r.map(() => ({ text: 'x'.repeat(100), at: 1 }))) });
  no({ ...make(), key: { ...key, scents: ['$(rm -rf)'] } });
  await assert.rejects(fromCode('hello'), /no code/);
});
