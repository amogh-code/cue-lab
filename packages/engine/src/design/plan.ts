import { Rng } from '../core/rng.ts';
import { sha256Hex } from '../core/sha256.ts';
import { matchedLists, sessionWords } from '../words/lists.ts';
import { familyDistance } from './distances.ts';
import { PLACES, SPOTS, TIMING, TUNES, WORDS_PER_ROUND, type Delay, type Modality, type RoundKind } from './protocol.ts';

/** Everything needed to rebuild a session. Nothing here identifies a person. */
export interface SessionKey {
  /** Random id that links one person's sessions. */
  person: string;
  /** How many sessions this person did before, of any kind. Decides which words come up. */
  index: number;
  modality: Modality;
  delay: Delay;
  /** How many sessions of this modality this person did before. Decides words per cue. */
  nth: number;
  seed: string;
  /** Smell only: the scents on the table. */
  scents?: readonly string[];
}

export interface CueRef {
  /** Which place, tune, scent or spot. */
  family: string;
  /** Which variation of it. */
  seed: string;
}

export interface RoundPlan {
  kind: RoundKind;
  /** Words studied with each cue. */
  load: number;
  /** One entry per group of words. Null in a plain round, where the groups differ in nothing but time. */
  cues: (CueRef | null)[];
  groups: string[][];
  /** Groups whose cue comes back at recall, in the order they come back. */
  cued: number[];
}

export interface SessionPlan {
  key: SessionKey;
  /** Hash of the seed, shown before the session starts. The seed itself is shown afterwards. */
  seal: string;
  rounds: RoundPlan[];
}

const LOADS = [2, 4, 8] as const;

/**
 * Words per cue for a person's nth session. Every run of three sessions holds
 * each load once, in random order. Two scents or two rooms can only make two
 * groups, so those always carry eight words each.
 */
export function loadFor(person: string, modality: Modality, nth: number): number {
  if (modality === 'smell' || modality === 'rooms') return 8;
  return new Rng(person, 'load', modality, Math.floor(nth / 3)).shuffle(LOADS)[nth % 3];
}

export function planSession(key: SessionKey): SessionPlan {
  const { person, index, modality, delay, nth, seed, scents = [] } = key;
  const overnight = delay === 'overnight';
  const kinds: RoundKind[] =
    overnight ? ['cue']
    : modality === 'rooms' ? ['cue', 'cue']
    : modality === 'smell' && scents.length < 4 ? ['cue', 'plain']
    : ['cue', 'control', 'plain'];
  if (modality === 'smell' && scents.length !== 2 && scents.length !== 4) {
    throw new Error('A smell session needs two or four scents');
  }
  const order = new Rng(seed, 'order').shuffle(kinds);

  const load = loadFor(person, modality, nth);
  const size = overnight ? 24 : WORDS_PER_ROUND;
  const perCue = overnight ? (load * 3) / 2 : load;
  const count = size / perCue;

  const words = sessionWords(person, index).slice(0, size * order.length);
  const lists = matchedLists(words, words.length / perCue, new Rng(seed, 'lists'));

  const cueSets = chooseCues(key, count, order.filter((k) => k !== 'plain').length);
  const rounds = order.map((kind, r): RoundPlan => {
    const cues = kind === 'plain' ? Array.from({ length: count }, () => null) : cueSets.shift()!;
    return {
      kind,
      load: perCue,
      cues,
      groups: lists.slice(r * count, (r + 1) * count).map((l) => l.map((w) => w.text)),
      cued: kind === 'cue' ? drawCued(seed, r, count) : [],
    };
  });
  return { key, seal: sealOf(seed), rounds };
}

export const sealOf = (seed: string): string => sha256Hex(`cue-lab seal ${seed}`);

/**
 * The draw the whole experiment rests on. Groups are paired in study order,
 * 1 with 2, 3 with 4 and so on, and a fair coin picks one of each pair to get
 * its cue back. It has a stream of its own, so nothing else in the plan can
 * lean on it.
 */
function drawCued(seed: string, round: number, count: number): number[] {
  const coin = new Rng(seed, 'cued', round);
  const cued: number[] = [];
  for (let pair = 0; pair < count; pair += 2) cued.push(pair + coin.int(2));
  return coin.shuffle(cued);
}

function chooseCues(key: SessionKey, count: number, rounds: number): CueRef[][] {
  const rng = new Rng(key.seed, 'cues');
  const variation = (r: number, i: number) => `${key.seed.slice(0, 12)}.${r}.${i}`;
  if (key.modality === 'rooms') {
    return Array.from({ length: rounds }, () => rng.shuffle(SPOTS).map((family) => ({ family, seed: '' })));
  }
  if (key.modality === 'smell') {
    const scents = rng.shuffle(key.scents!);
    return Array.from({ length: rounds }, (_, r) => scents.slice(r * 2, r * 2 + 2).map((family) => ({ family, seed: '' })));
  }
  // Of 60 random deals, keep the one whose closest pair within a round is furthest apart.
  const modality = key.modality;
  const families: readonly string[] = modality === 'music' ? TUNES : PLACES;
  let best: string[] = [], bestScore = -1;
  for (let t = 0; t < 60; t++) {
    const deal = rng.shuffle(families).slice(0, count * rounds);
    let closest = 1000, total = 0;
    for (let r = 0; r < rounds; r++) {
      for (let i = r * count; i < (r + 1) * count; i++) {
        for (let j = r * count; j < i; j++) {
          const d = familyDistance(modality, deal[i], deal[j]);
          closest = Math.min(closest, d);
          total += d;
        }
      }
    }
    const score = closest * 1000000 + total;
    if (score > bestScore) { bestScore = score; best = deal; }
  }
  return Array.from({ length: rounds }, (_, r) =>
    best.slice(r * count, (r + 1) * count).map((family, i) => ({ family, seed: variation(r, i) })));
}

export interface Sum { text: string; correct: boolean }

/** The arithmetic between study and recall. Half are right; wrong ones miss by one or two. */
export function sums(seed: string, round: number, n = 60): Sum[] {
  const rng = new Rng(seed, 'sums', round);
  return Array.from({ length: n }, () => {
    const a = 3 + rng.int(7), b = 2 + rng.int(8), c = 1 + rng.int(Math.min(9, a + b - 1));
    const right = a + b - c;
    const correct = rng.int(2) === 0;
    const off = (1 + rng.int(2)) * (rng.int(2) ? 1 : -1);
    const shown = correct ? right : right + off < 0 ? right + 2 : right + off;
    return { text: `${a} + ${b} \u2212 ${c} = ${shown}`, correct };
  });
}

export type Step =
  | { type: 'lead'; at: number; until: number; group: number }
  | { type: 'word'; at: number; until: number; group: number; slot: number; text: string };

/** The study phase as a timetable in milliseconds. */
export function studyTimetable(round: RoundPlan, modality: Modality): Step[] {
  const lead = modality === 'smell' && round.kind !== 'plain' ? TIMING.smellLeadMs : TIMING.leadMs;
  const steps: Step[] = [];
  let t = 0;
  round.groups.forEach((group, g) => {
    steps.push({ type: 'lead', at: t, until: (t += lead), group: g });
    group.forEach((text, slot) => {
      steps.push({ type: 'word', at: t, until: (t += TIMING.wordMs), group: g, slot, text });
    });
  });
  return steps;
}

/** Which group's cue is playing at a moment of recall, or -1 for none. */
export function cueAt(round: RoundPlan, ms: number): number {
  if (!round.cued.length) return -1;
  return round.cued[Math.floor(ms / TIMING.segmentMs) % round.cued.length];
}
