import { planSession, type SessionKey, type SessionPlan } from './design/plan.ts';
import { MODALITIES, PROTOCOL, type Modality, type RoundKind } from './design/protocol.ts';
import { scoreRecall, type Typed } from './score/recall.ts';
import type { Pair } from './stats/evidence.ts';
import type { Cell, Status } from './stats/model.ts';

/** A finished session. The words and cues are not stored: they are dealt again from the key. */
export interface SessionRecord {
  v: number;
  key: SessionKey;
  /** What was typed in each round, with milliseconds since recall began. */
  typed: Typed[][];
  /** Sums answered and answered correctly, per round. */
  sums: [number, number][];
  /** Milliseconds the page was hidden while words were shown or recalled. */
  away: number;
  /** "Did you write any words down?" */
  wrote: boolean;
  phone: boolean;
}

export interface WordResult { text: string; status: Status; group: number; at: number | null }
export interface RoundResult { kind: RoundKind; load: number; words: WordResult[]; pairs: Pair[]; extra: string[] }
export interface SessionResult { plan: SessionPlan; rounds: RoundResult[]; pairs: Pair[]; cells: Cell[]; counts: Record<Status, { got: number; of: number }>; usable: string | null }

/** Marks a session from nothing but its record. Anyone holding the record gets the same answer. */
export function evaluate(rec: SessionRecord): SessionResult {
  const plan = planSession(rec.key), rounds: RoundResult[] = [], cells: Cell[] = [], earlier: string[] = [];
  const counts: SessionResult['counts'] = { cued: { got: 0, of: 0 }, uncued: { got: 0, of: 0 }, control: { got: 0, of: 0 }, plain: { got: 0, of: 0 } };
  plan.rounds.forEach((r, i) => {
    const studied = r.groups.flat(), score = scoreRecall(rec.typed[i] ?? [], studied, earlier);
    const words = r.groups.flatMap((g, k) => g.map((text): WordResult => ({ text, group: k, status: r.kind === 'cue' ? (r.cued.includes(k) ? 'cued' : 'uncued') : r.kind, at: score.recalled.get(text) ?? null })));
    const got = r.groups.map((g) => g.filter((w) => score.recalled.has(w)).length), pairs: Pair[] = [];
    if (r.kind === 'cue') for (let k = 0; k < got.length; k += 2) { const first = r.cued.includes(k); pairs.push({ cued: got[first ? k : k + 1], uncued: got[first ? k + 1 : k] }); }
    for (const status of ['cued', 'uncued', 'control', 'plain'] as const) {
      const mine = words.filter((w) => w.status === status);
      if (!mine.length) continue;
      const recalled = mine.filter((w) => w.at !== null).length;
      counts[status].got += recalled; counts[status].of += mine.length;
      cells.push({ person: rec.key.person, round: `${rec.key.person}.${rec.key.index}.${i}`, status, load: r.load, position: i, recalled, of: mine.length });
    }
    rounds.push({ kind: r.kind, load: r.load, words, pairs, extra: score.entries.filter((e) => e.verdict === 'intrusion' || e.verdict === 'earlier').map((e) => e.text) });
    earlier.push(...studied);
  });
  return { plan, rounds, pairs: rounds.flatMap((r) => r.pairs), cells, counts, usable: problem(rec) };
}

/** The rules for leaving a session out, fixed before any data came in. None of them looks at the result. */
export function problem(rec: SessionRecord): string | null {
  if (rec.wrote) return 'words were written down';
  if (rec.away > 5000) return 'the page was left while words were on';
  if (rec.sums.some(([n, right]) => n < 2 || right / n < 0.6)) return 'the sums were skipped or guessed';
  if (rec.typed.some((t) => t.length === 0)) return 'a round had nothing typed';
  return null;
}

const text = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;

/** Turns untrusted JSON into a record, or explains what is wrong with it. */
export function readRecord(json: unknown): SessionRecord {
  const bad = (why: string): never => { throw new Error(`Not a Cue Lab result: ${why}`); };
  const o = json as SessionRecord;
  if (typeof o !== 'object' || o === null || o.v !== PROTOCOL) return bad('unknown version');
  const k = o.key;
  if (typeof k !== 'object' || k === null || !text(k.person, 40) || !text(k.seed, 64) || !/^[\w-]+$/.test(k.person + k.seed)) return bad('key');
  if (!MODALITIES.includes(k.modality as Modality) || ![k.index, k.nth].every((n) => Number.isInteger(n) && n >= 0 && n < 1000)) return bad('session number');
  if (k.scents !== undefined && !(Array.isArray(k.scents) && k.scents.length <= 4 && k.scents.every((s) => text(s, 20) && /^[a-z ]+$/.test(s)))) return bad('scents');
  const n = planSession({ ...k }).rounds.length;
  if (!Array.isArray(o.typed) || o.typed.length !== n || !o.typed.every((r) => Array.isArray(r) && r.length <= 80 && r.every((t) => text(t?.text, 60) && Number.isFinite(t.at) && t.at >= 0 && t.at < 200000))) return bad('typed words');
  if (!Array.isArray(o.sums) || o.sums.length !== n || !o.sums.every((s) => Array.isArray(s) && s.length === 2 && s.every((x) => Number.isInteger(x) && x >= 0 && x < 200) && s[1] <= s[0])) return bad('sums');
  if (!Number.isFinite(o.away) || o.away < 0 || typeof o.wrote !== 'boolean' || typeof o.phone !== 'boolean') return bad('answers');
  const key: SessionKey = { person: k.person, index: k.index, modality: k.modality, nth: k.nth, seed: k.seed, ...(k.scents ? { scents: [...k.scents] } : {}) };
  return { v: PROTOCOL, key, typed: o.typed.map((r) => r.map((t) => ({ text: t.text, at: Math.round(t.at) }))), sums: o.sums.map((s) => [s[0], s[1]]), away: Math.round(o.away), wrote: o.wrote, phone: o.phone };
}

const through = async (bytes: Uint8Array, by: CompressionStream | DecompressionStream, max = 1e6): Promise<Uint8Array> => {
  const out: Uint8Array[] = []; let size = 0;
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(by as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > max) throw new Error('Not a Cue Lab result: too large'); out.push(value); }
  const all = new Uint8Array(size); let at = 0; for (const c of out) { all.set(c, at); at += c.length; } return all;
};

/** A record as a short code that fits in a link. */
export async function toCode(rec: SessionRecord): Promise<string> {
  const z = await through(new TextEncoder().encode(JSON.stringify(rec)), new CompressionStream('deflate-raw'));
  let s = ''; for (const b of z) s += String.fromCharCode(b);
  return `cuelab${PROTOCOL}.${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export async function fromCode(message: string): Promise<SessionRecord> {
  const m = message.match(/cuelab(\d+)\.([\w-]{20,20000})/);
  if (!m) throw new Error('Not a Cue Lab result: no code found');
  const raw = atob(m[2].replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = await through(Uint8Array.from(raw, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
  return readRecord(JSON.parse(new TextDecoder().decode(bytes)));
}

