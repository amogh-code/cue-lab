import { freshId } from '@engine/core/rng.ts';
import type { Modality } from '@engine/design/protocol.ts';
import { readRecord, type SessionRecord } from '@engine/record.ts';

interface Saved { person: string; done: SessionRecord[] }
const KEY = 'cue-lab-1';

/** This visitor's own sessions. They stay in this browser. */
export function load(): Saved {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null; if (s?.person && Array.isArray(s.done)) return { person: s.person, done: s.done.flatMap((r) => { try { return [readRecord(r)]; } catch { return []; } }) }; } catch { /* start fresh */ }
  return { person: freshId(), done: [] };
}
export function save(rec: SessionRecord): Saved {
  const s = load(); s.person = rec.key.person; s.done.push(rec);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window */ }
  return s;
}
export function forget(): void { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } }
export const nthOf = (s: Saved, m: Modality): number => s.done.filter((r) => r.key.modality === m).length;
