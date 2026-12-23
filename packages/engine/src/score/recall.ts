import near from '../words/near.json' with { type: 'json' };
import { lookup } from '../words/pool.ts';
import { editDistance } from './distance.ts';
import { soundKey } from './phonetic.ts';

/** One thing typed during recall, and when, in milliseconds from the start of recall. */
export interface Typed { text: string; at: number }

export type Verdict =
  | 'hit'        // a word from this round
  | 'repeat'     // a word from this round, already given
  | 'earlier'    // a word from an earlier round of this session
  | 'intrusion'; // a word that was never shown

export interface Scored extends Typed { verdict: Verdict; word: string | null }

export interface RecallScore {
  entries: Scored[];
  /** Words of this round that came back, with the time of the first correct entry. */
  recalled: Map<string, number>;
}

const realThings = new Set<string>(near as string[]);

/** Lower case, letters only. "The dough-nut!" becomes "doughnut". */
export function normalise(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z\s]/g, '').trim()
    .replace(/^(a|an|the|some|my)\s+(?=\S)/, '').replace(/\s+/g, '');
}

function singulars(s: string): string[] {
  const out = [s];
  if (s.endsWith('ies')) out.push(`${s.slice(0, -3)}y`);
  if (s.endsWith('ves')) out.push(`${s.slice(0, -3)}f`, `${s.slice(0, -3)}fe`);
  if (s.endsWith('es')) out.push(s.slice(0, -2));
  if (s.endsWith('s') && !s.endsWith('ss')) out.push(s.slice(0, -1));
  return out;
}

const irregular: Record<string, string> = {
  mice: 'mouse', geese: 'goose', oxen: 'ox', donut: 'doughnut', donuts: 'doughnut', omelet: 'omelette', yoghurt: 'yogurt',
  kabob: 'kebab', plier: 'pliers', glass: 'glasses', scissor: 'scissors', goggle: 'goggles', tong: 'tongs', stair: 'stairs',
};

/** How many slips a word can survive. Three-letter words must be right. */
const slack = (length: number) => (length <= 3 ? 0 : length <= 5 ? 1 : length <= 8 ? 2 : 3);

/** The candidate a typed word means, or null. Never guesses between two equally close candidates. */
export function match(typed: string, candidates: readonly string[]): string | null {
  const t = normalise(typed);
  if (!t) return null;
  const forms = singulars(irregular[t] ?? t);
  for (const f of forms) if (candidates.includes(f)) return f;
  // A correctly spelt name of something else is not a typo.
  if (forms.some((f) => lookup(f) || realThings.has(f))) return null;

  let best: string | null = null, bestD = Infinity, tie = false;
  for (const c of candidates) {
    for (const f of forms) {
      const d = editDistance(f, c, 3);
      if (d > slack(c.length)) continue;
      if (d < bestD) { bestD = d; best = c; tie = false; } else if (d === bestD && c !== best) tie = true;
    }
  }
  if (best && !tie) return best;
  if (best) return null;

  const key = soundKey(forms[0]);
  if (key.length < 2) return null;
  const alike = candidates.filter((c) => soundKey(c) === key && editDistance(forms[0], c, 4) <= Math.ceil(c.length / 2));
  return alike.length === 1 ? alike[0] : null;
}

/** Splits "cat, dog hen" into words when that explains more than reading it as one. */
export function splitEntry(text: string, candidates: readonly string[]): string[] {
  const byComma = text.split(/[,;/\n]+/).map((s) => s.trim()).filter(Boolean);
  return byComma.flatMap((part) => {
    const pieces = part.split(/\s+/);
    if (pieces.length < 2 || match(part, candidates)) return [part];
    return pieces.filter((p) => match(p, candidates)).length >= 2 ? pieces : [part];
  });
}

/** Marks everything typed in one recall. Knows nothing about cues, so it cannot favour any. */
export function scoreRecall(typed: readonly Typed[], studied: readonly string[], earlier: readonly string[] = []): RecallScore {
  const entries: Scored[] = [];
  const recalled = new Map<string, number>();
  for (const { text, at } of typed) {
    for (const piece of splitEntry(text, studied)) {
      if (!normalise(piece)) continue;
      const word = match(piece, studied);
      if (word) {
        const verdict = recalled.has(word) ? 'repeat' : 'hit';
        if (verdict === 'hit') recalled.set(word, at);
        entries.push({ text: piece, at, verdict, word });
      } else {
        const old = match(piece, earlier);
        entries.push({ text: piece, at, verdict: old ? 'earlier' : 'intrusion', word: old });
      }
    }
  }
  return { entries, recalled };
}
