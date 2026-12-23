import { Rng } from '../core/rng.ts';
import { editDistance } from '../score/distance.ts';
import { POOL, alike, type Word } from './pool.ts';

export const WORDS_PER_SESSION = 48;

/** How many sessions one person can do before any word repeats. */
export const SESSIONS_PER_CYCLE = Math.floor(POOL.length / WORDS_PER_SESSION);

/** Two words that must not share a session: one typo apart, or near-synonyms. */
export const clash = (a: Word, b: Word): boolean => editDistance(a.text, b.text, 1) <= 1 || alike(a, b, 90);

const cycles = new Map<string, Word[][]>();

/**
 * Deals the whole pool into sessions for one person. No word comes back until
 * the pool runs out, and no session holds two words that could be confused.
 */
export function dealPool(person: string, cycle: number): Word[][] {
  const key = `${person} ${cycle}`;
  const hit = cycles.get(key);
  if (hit) return hit;
  const rng = new Rng(person, 'deal', cycle);
  const sessions: Word[][] = Array.from({ length: SESSIONS_PER_CYCLE }, () => []);
  const held: Word[] = [];
  let turn = 0;
  for (const w of rng.shuffle(POOL)) {
    let placed = false;
    for (let k = 0; k < sessions.length && !placed; k++) {
      const s = sessions[(turn + k) % sessions.length];
      if (s.length < WORDS_PER_SESSION && !s.some((x) => clash(x, w))) { s.push(w); placed = true; turn++; }
    }
    if (!placed) held.push(w);
  }
  // A few words may fit nowhere near the end. Trade each for one that can move.
  for (const s of sessions) {
    while (s.length < WORDS_PER_SESSION) {
      const w = held.shift();
      if (!w) throw new Error('word pool exhausted');
      if (!s.some((x) => clash(x, w))) { s.push(w); continue; }
      trade: for (const other of sessions) {
        if (other === s) continue;
        for (let i = 0; i < other.length; i++) {
          const out = other[i];
          if (s.some((x) => clash(x, out))) continue;
          if (other.some((x, j) => j !== i && clash(x, w))) continue;
          other[i] = w;
          s.push(out);
          break trade;
        }
      }
    }
  }
  if (cycles.size > 8) cycles.clear();
  cycles.set(key, sessions);
  return sessions;
}

export function sessionWords(person: string, index: number): Word[] {
  return dealPool(person, Math.floor(index / SESSIONS_PER_CYCLE))[index % SESSIONS_PER_CYCLE];
}

/** Integer z-scores times 16 against the pool, for the three things that make words easier to recall. */
const traits: ((w: Word) => number)[] = (() => {
  const make = (get: (w: Word) => number) => {
    const n = POOL.length;
    let sum = 0;
    for (const w of POOL) sum += get(w);
    let ss = 0;
    for (const w of POOL) ss += (n * get(w) - sum) ** 2;
    const sd = Math.sqrt(ss / n); // sqrt is exact to the last bit in every engine
    const z = new Map(POOL.map((w) => [w, Math.round((16 * (n * get(w) - sum)) / sd)]));
    return (w: Word) => z.get(w)!;
  };
  return [make((w) => w.letters), make((w) => w.syllables), make((w) => w.zipf)];
})();

/**
 * How badly a set of lists is matched. Lists that differ in word length,
 * syllables or familiarity cost more; so does a list with two words of one
 * kind, since "all the birds" is a cue of its own.
 */
export function mismatch(lists: readonly (readonly Word[])[]): number {
  let cost = 0;
  for (const list of lists) {
    for (const t of traits) {
      let s = 0;
      for (const w of list) s += t(w);
      cost += s * s;
    }
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (list[i].category === list[j].category) cost += 3000;
        if (alike(list[i], list[j], 60)) cost += 1200;
      }
    }
  }
  return cost;
}

/** Splits words into `count` equal lists matched on length, syllables, familiarity and topic. */
export function matchedLists(words: readonly Word[], count: number, rng: Rng, swaps = 1500): Word[][] {
  const size = words.length / count;
  if (!Number.isInteger(size)) throw new Error(`${words.length} words do not split into ${count} lists`);
  const order = rng.shuffle(words);
  const lists = Array.from({ length: count }, (_, i) => order.slice(i * size, (i + 1) * size));
  const cost = lists.map((l) => mismatch([l]));
  for (let n = 0; n < swaps; n++) {
    const a = rng.int(count);
    const b = (a + 1 + rng.int(count - 1)) % count;
    const i = rng.int(size), j = rng.int(size);
    const A = lists[a], B = lists[b];
    [A[i], B[j]] = [B[j], A[i]];
    const ca = mismatch([A]), cb = mismatch([B]);
    if (ca + cb < cost[a] + cost[b]) { cost[a] = ca; cost[b] = cb; } else [A[i], B[j]] = [B[j], A[i]];
  }
  // Which matched list goes where is decided last, by chance alone.
  return rng.shuffle(lists).map((l) => rng.shuffle(l));
}
