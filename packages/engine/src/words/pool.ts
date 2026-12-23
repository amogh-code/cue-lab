import data from './pool.json' with { type: 'json' };

export interface Word {
  readonly text: string;
  readonly category: number;
  readonly letters: number;
  readonly syllables: number;
  /** Zipf frequency times 100: 300 is once per million words, 500 is a hundred per million. */
  readonly zipf: number;
  /** Small semantic vector, integers. */
  readonly vec: readonly number[];
  readonly norm2: number;
}

export const CATEGORIES: readonly string[] = data.categories;

export const POOL: readonly Word[] = (data.words as (string | number)[][]).map((row) => {
  const [text, category, letters, syllables, zipf, ...vec] = row as [string, ...number[]];
  return { text, category, letters, syllables, zipf, vec, norm2: vec.reduce((s, x) => s + x * x, 0) };
});

const byText = new Map(POOL.map((w) => [w.text, w]));
export const lookup = (text: string): Word | undefined => byText.get(text);

export function word(text: string): Word {
  const w = byText.get(text);
  if (!w) throw new Error(`"${text}" is not in the word pool`);
  return w;
}

/** Whether the cosine similarity of two words is above percent/100. Integers only, so every browser agrees. */
export function alike(a: Word, b: Word, percent: number): boolean {
  let dot = 0;
  for (let i = 0; i < a.vec.length; i++) dot += a.vec[i] * b.vec[i];
  return dot > 0 && dot * dot * 10000 > percent * percent * a.norm2 * b.norm2;
}
