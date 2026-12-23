import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/core/rng.ts';
import { POOL } from '../src/words/pool.ts';
import { SESSIONS_PER_CYCLE, WORDS_PER_SESSION, clash, dealPool, matchedLists, mismatch, sessionWords } from '../src/words/lists.ts';

test('the pool is clean', () => {
  assert.ok(POOL.length >= 600);
  assert.equal(new Set(POOL.map((w) => w.text)).size, POOL.length);
  for (const w of POOL) {
    assert.match(w.text, /^[a-z]{3,9}$/);
    assert.equal(w.vec.length, 16);
    assert.equal(w.letters, w.text.length);
    assert.ok(w.syllables >= 1 && w.syllables <= 4, w.text);
  }
});

test('dealing never repeats a word within a cycle and never seats two confusable words together', () => {
  for (const person of ['ana', 'bo', 'chandra', 'dee']) {
    const sessions = dealPool(person, 0);
    assert.equal(sessions.length, SESSIONS_PER_CYCLE);
    const all = sessions.flat();
    assert.equal(all.length, SESSIONS_PER_CYCLE * WORDS_PER_SESSION);
    assert.equal(new Set(all).size, all.length);
    for (const s of sessions) for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) {
      assert.ok(!clash(s[i], s[j]), `${s[i].text} and ${s[j].text} share a session`);
    }
  }
});

test('people get different deals, and a new cycle is a new deal', () => {
  const a = sessionWords('ana', 0).map((w) => w.text).join();
  assert.notEqual(a, sessionWords('bo', 0).map((w) => w.text).join());
  assert.notEqual(a, sessionWords('ana', SESSIONS_PER_CYCLE).map((w) => w.text).join());
});

test('matched lists are far better matched than random ones', () => {
  let matched = 0, random = 0;
  for (let s = 0; s < 30; s++) {
    const words = sessionWords('ana', s % SESSIONS_PER_CYCLE);
    for (const count of [6, 12, 24]) {
      const rng = new Rng('match', s, count);
      const lists = matchedLists(words, count, rng);
      assert.deepEqual(lists.flat().map((w) => w.text).sort(), words.map((w) => w.text).sort());
      assert.ok(lists.every((l) => l.length === 48 / count));
      matched += mismatch(lists);
      const shuffled = rng.shuffle(words);
      random += mismatch(Array.from({ length: count }, (_, i) => shuffled.slice((i * 48) / count, ((i + 1) * 48) / count)));
    }
  }
  assert.ok(matched < random / 5, `matched ${matched} vs random ${random}`);
});
