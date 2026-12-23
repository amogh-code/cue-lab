import data from './distances.json' with { type: 'json' };
import { PLACES, TUNES } from './protocol.ts';

/**
 * How different two families look or sound, 0 to 100, measured from the cues
 * themselves (see tools/cue-distances). The planner uses it to keep the cues
 * within one round well apart.
 */
export function familyDistance(modality: 'music' | 'place', a: string, b: string): number {
  const names: readonly string[] = modality === 'music' ? TUNES : PLACES;
  return data[modality][names.indexOf(a)][names.indexOf(b)];
}
