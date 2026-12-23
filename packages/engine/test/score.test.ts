import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/core/rng.ts';
import { editDistance } from '../src/score/distance.ts';
import { match, normalise, scoreRecall } from '../src/score/recall.ts';
import { sessionWords } from '../src/words/lists.ts';
import { POOL } from '../src/words/pool.ts';
import near from '../src/words/near.json' with { type: 'json' };

const LIST = ['necklace', 'goat', 'kettle', 'butterfly', 'mouse', 'cherry', 'spoon', 'bicycle', 'glasses', 'knife', 'doughnut', 'ant', 'bus', 'loaf', 'ladder', 'yogurt'];

test('edit distance counts a swap of neighbours as one slip', () => {
  assert.equal(editDistance('kettel', 'kettle'), 1);
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('', 'abc'), 3);
  assert.equal(editDistance('abcdef', 'uvwxyz', 2), 3);
});

test('real spellings, plurals, slips and sound-alikes all count', () => {
  const cases: [string, string | null][] = [
    ['necklace', 'necklace'], [' Necklace ', 'necklace'], ['the kettle', 'kettle'], ['kettel', 'kettle'],
    ['cherries', 'cherry'], ['mice', 'mouse'], ['knives', 'knife'], ['loaves', 'loaf'], ['buses', 'bus'], ['ants', 'ant'],
    ['bycicle', 'bicycle'], ['nekless', 'necklace'], ['butter fly', 'butterfly'], ['dough-nut', 'doughnut'],
    ['donut', 'doughnut'], ['glass', 'glasses'], ['yoghurt', 'yogurt'], ['latter', 'ladder'], ['spon', 'spoon'],
  ];
  for (const [typed, want] of cases) assert.equal(match(typed, LIST), want, typed);
});

test('a different real thing is not a typo', () => {
  for (const typed of ['coat', 'boat', 'moose', 'cat', 'tooth', 'lion', 'table', '', '???', 'xx']) assert.equal(match(typed, LIST), null, typed);
});

test('ambiguous slips are refused rather than guessed', () => {
  assert.equal(match('chack', ['chalk', 'check']), null);
});

test('scoring separates hits, repeats, words from earlier rounds and intrusions', () => {
  const s = scoreRecall(
    [{ text: 'goat', at: 900 }, { text: 'goats', at: 2000 }, { text: 'tiger', at: 3000 }, { text: 'umbrella', at: 4000 }, { text: 'spoon, bus knife', at: 5000 }, { text: '  ', at: 6000 }],
    LIST, ['tiger', 'pillow'],
  );
  assert.deepEqual(s.entries.map((e) => e.verdict), ['hit', 'repeat', 'earlier', 'intrusion', 'hit', 'hit', 'hit']);
  assert.deepEqual([...s.recalled.keys()], ['goat', 'spoon', 'bus', 'knife']);
  assert.equal(s.recalled.get('goat'), 900);
});

/** One slip of a finger on a QWERTY keyboard. */
export function slip(w: string, rng: Rng): string {
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const i = 1 + rng.int(w.length - 1);
  switch (rng.int(4)) {
    case 0: return w.slice(0, i) + w.slice(i + 1);
    case 1: return w.slice(0, i) + w[i] + w.slice(i);
    case 2: return w.slice(0, i - 1) + w[i] + w[i - 1] + w.slice(i + 1);
    default: {
      const row = rows.find((r) => r.includes(w[i]))!;
      const p = row.indexOf(w[i]);
      return w.slice(0, i) + row[p === 0 ? 1 : p === row.length - 1 ? p - 1 : p + (rng.int(2) ? 1 : -1)] + w.slice(i + 1);
    }
  }
}

test('one-key slips are nearly always understood, and never as the wrong word', () => {
  const rng = new Rng('slips');
  let right = 0, wrong = 0, n = 0;
  for (let s = 0; s < 13; s++) {
    const words = sessionWords('typist', s).map((w) => w.text);
    for (let r = 0; r < 3; r++) {
      const list = words.slice(r * 16, r * 16 + 16);
      for (const w of list) for (let k = 0; k < 6; k++) {
        if (w.length < 4) continue;
        const got = match(slip(w, rng), list);
        n++;
        if (got === w) right++; else if (got) wrong++;
      }
    }
  }
  assert.ok(right / n > 0.95, `understood ${right} of ${n}`);
  assert.ok(wrong / n < 0.001, `misread ${wrong} of ${n}`);
});

test('real words are never swallowed by a list they were not on', () => {
  let swallowed = 0, n = 0;
  for (let s = 0; s < 13; s++) {
    const list = sessionWords('reader', s).slice(0, 16).map((w) => w.text);
    for (const other of [...POOL.map((w) => w.text), ...(near as string[])]) {
      if (list.includes(other)) continue;
      n++;
      const got = match(other, list);
      if (got && got.replace(/s$/, '') !== other.replace(/s$/, '')) swallowed++;
    }
  }
  assert.equal(swallowed, 0, `${swallowed} of ${n}`);
});

test('normalise strips articles, accents and punctuation', () => {
  assert.equal(normalise('  The Café!  '), 'cafe');
  assert.equal(normalise('A'), 'a');
});
