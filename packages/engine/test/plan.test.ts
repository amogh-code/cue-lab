import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256Hex } from '../src/core/sha256.ts';
import { PLACES, TIMING, TUNES } from '../src/design/protocol.ts';
import { cueAt, loadFor, planSession, studyTimetable, sums, type SessionKey } from '../src/design/plan.ts';

const key = (over: Partial<SessionKey> = {}): SessionKey =>
  ({ person: 'p', index: 0, modality: 'place', delay: 'short', nth: 0, seed: 's', ...over });
const SCENTS = ['coffee', 'orange', 'clove', 'soap'];

test('the same key always gives the same plan', () => {
  assert.deepEqual(planSession(key()), planSession(key()));
  assert.notDeepEqual(planSession(key()).rounds, planSession(key({ seed: 't' })).rounds);
});

test('music and place sessions have three rounds of sixteen words, each word once', () => {
  for (let i = 0; i < 40; i++) {
    const modality = i % 2 ? 'music' : 'place';
    const plan = planSession(key({ seed: `x${i}`, nth: i, index: i, modality }));
    assert.deepEqual(plan.rounds.map((r) => r.kind).sort(), ['control', 'cue', 'plain']);
    const words = plan.rounds.flatMap((r) => r.groups.flat());
    assert.equal(words.length, 48);
    assert.equal(new Set(words).size, 48);
    const load = loadFor('p', modality, i);
    const families: readonly string[] = modality === 'music' ? TUNES : PLACES;
    const used = plan.rounds.flatMap((r) => r.cues).filter((c) => c !== null).map((c) => c.family);
    assert.equal(new Set(used).size, used.length, 'a family appears twice in one session');
    assert.ok(used.every((f) => families.includes(f)));
    for (const r of plan.rounds) {
      assert.equal(r.groups.length, 16 / load);
      assert.ok(r.groups.every((g) => g.length === load));
      assert.equal(r.cued.length, r.kind === 'cue' ? 8 / load : 0);
      assert.equal(r.cues.every((c) => c === null), r.kind === 'plain');
    }
  }
});

test('exactly one group of each neighbouring pair is cued, by a fair coin', () => {
  let first = 0, n = 0;
  const patterns = new Map<string, number>();
  for (let i = 0; i < 3000; i++) {
    const plan = planSession(key({ seed: `coin${i}`, nth: [0, 1, 2].find((k) => loadFor('p', 'place', k) === 4)! }));
    const round = plan.rounds.find((r) => r.kind === 'cue')!;
    const sorted = round.cued.slice().sort((a, b) => a - b);
    assert.deepEqual(sorted.map((g) => g >> 1), [0, 1]);
    for (const g of sorted) { n++; if (g % 2 === 0) first++; }
    patterns.set(sorted.join(), (patterns.get(sorted.join()) ?? 0) + 1);
  }
  assert.ok(Math.abs(first / n - 0.5) < 0.025, `first of pair cued ${first} of ${n}`);
  assert.equal(patterns.size, 4);
  for (const c of patterns.values()) assert.ok(Math.abs(c - 750) < 95, `pattern count ${c}`);
});

test('each run of three sessions holds every load once', () => {
  for (const person of ['a', 'b', 'c']) for (let block = 0; block < 5; block++) {
    assert.deepEqual([0, 1, 2].map((k) => loadFor(person, 'music', block * 3 + k)).sort(), [2, 4, 8]);
  }
});

test('smell uses the kit without repeating a scent, and shrinks to two rounds with two scents', () => {
  const four = planSession(key({ modality: 'smell', scents: SCENTS }));
  assert.equal(four.rounds.length, 3);
  assert.deepEqual(four.rounds.flatMap((r) => r.cues).filter((c) => c !== null).map((c) => c.family).sort(), SCENTS.slice().sort());
  const two = planSession(key({ modality: 'smell', scents: SCENTS.slice(0, 2) }));
  assert.deepEqual(two.rounds.map((r) => r.kind).sort(), ['cue', 'plain']);
  assert.throws(() => planSession(key({ modality: 'smell', scents: ['one'] })));
});

test('rooms are two cue rounds over two spots', () => {
  const plan = planSession(key({ modality: 'rooms' }));
  assert.deepEqual(plan.rounds.map((r) => r.kind), ['cue', 'cue']);
  for (const r of plan.rounds) {
    assert.deepEqual(r.cues.map((c) => c!.family).sort(), ['first', 'second']);
    assert.equal(r.cued.length, 1);
  }
});

test('overnight sessions are one round of twenty-four words', () => {
  for (const nth of [0, 1, 2]) {
    const plan = planSession(key({ delay: 'overnight', nth }));
    assert.equal(plan.rounds.length, 1);
    const r = plan.rounds[0];
    assert.equal(r.groups.flat().length, 24);
    assert.equal(r.groups.length % 2, 0);
    assert.equal(r.cued.length, r.groups.length / 2);
  }
});

test('the study timetable is gapless and equal across round kinds', () => {
  const plan = planSession(key());
  const lengths = plan.rounds.map((r) => {
    const steps = studyTimetable(r, 'place');
    for (let i = 1; i < steps.length; i++) assert.equal(steps[i].at, steps[i - 1].until);
    return steps.at(-1)!.until;
  });
  assert.equal(new Set(lengths).size, 1);
});

test('returning cues take turns through recall and nothing returns in other rounds', () => {
  const plan = planSession(key());
  for (const r of plan.rounds) {
    const seen: number[] = [];
    for (let t = 0; t < TIMING.recallMs; t += TIMING.segmentMs) seen.push(cueAt(r, t));
    if (r.kind === 'cue') assert.deepEqual([...new Set(seen)].sort(), r.cued.slice().sort());
    else assert.ok(seen.every((g) => g === -1));
  }
});

test('sums are marked correctly and about half are right', () => {
  let right = 0;
  for (const s of sums('seed', 0, 600)) {
    const m = s.text.match(/^(\d+) \+ (\d+) \u2212 (\d+) = (\d+)$/)!;
    assert.equal(Number(m[1]) + Number(m[2]) - Number(m[3]) === Number(m[4]), s.correct, s.text);
    if (s.correct) right++;
  }
  assert.ok(right > 250 && right < 350);
});

test('the seal hides the seed but binds to it', () => {
  const plan = planSession(key({ seed: 'abc' }));
  assert.equal(plan.seal, sha256Hex('cue-lab seal abc'));
  assert.ok(!plan.seal.includes('abc'));
});
