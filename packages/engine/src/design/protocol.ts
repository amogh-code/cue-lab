/**
 * The experiment, as constants. Changing any of these changes the experiment,
 * so they carry a version: every saved session names the protocol it ran.
 */
export const PROTOCOL = 1;

export type Modality = 'music' | 'place' | 'smell';
export const MODALITIES: readonly Modality[] = ['music', 'place', 'smell'];

/**
 * cue      Study with cues. At recall, half of them come back.
 * control  Study with cues. At recall, none come back.
 * plain    No cue at any point.
 */
export type RoundKind = 'cue' | 'control' | 'plain';

export const WORDS_PER_ROUND = 16;

export const TIMING = {
  /** The cue alone, before its first word. Plain rounds get an empty screen for as long. */
  leadMs: 2500,
  /** Swapping one cup for the next takes longer than fading in a picture. */
  smellLeadMs: 12000,
  wordMs: 3500,
  /** Mental arithmetic between study and recall, so nobody recites from working memory. */
  sumsMs: 20000,
  recallMs: 60000,
  /** How long each returning cue stays before the next one takes over. */
  segmentMs: 15000,
} as const;

export const PLACES = [
  'reef', 'dunes', 'pines', 'city', 'library', 'terraces', 'mars', 'harbour',
  'ghats', 'cavern', 'orchard', 'orbit', 'fungi', 'train', 'rooftops', 'aurora',
] as const;
export type PlaceFamily = (typeof PLACES)[number];

export const TUNES = [
  'felt', 'musicbox', 'marimba', 'raga', 'chip', 'organ', 'surf', 'dub',
  'drift', 'bossa', 'synthwave', 'pizzicato', 'gamelan', 'brass', 'flute', 'lofi',
] as const;
export type TuneFamily = (typeof TUNES)[number];
