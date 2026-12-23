import { sha256, utf8 } from './sha256.ts';

/**
 * Seeded random numbers. Every draw is integer arithmetic, so the same seed
 * gives the same experiment on every browser, now and in ten years. That is
 * what lets anyone re-derive a session from its seed and check it.
 *
 * Streams are named: `new Rng(seed, 'round', 2, 'cued')`. Adding a draw to one
 * stream can never shift another.
 */
export class Rng {
  #a: number;
  #b: number;
  #c: number;
  #d: number;

  constructor(...key: (string | number)[]) {
    const digest = sha256(utf8(key.join('\u001f')));
    const v = new DataView(digest.buffer);
    this.#a = v.getUint32(0);
    this.#b = v.getUint32(4);
    this.#c = v.getUint32(8);
    this.#d = v.getUint32(12) | 1;
    for (let i = 0; i < 12; i++) this.u32();
  }

  /** Uniform 32-bit integer (sfc32). */
  u32(): number {
    const t = (((this.#a + this.#b) | 0) + this.#d) | 0;
    this.#d = (this.#d + 1) | 0;
    this.#a = this.#b ^ (this.#b >>> 9);
    this.#b = (this.#c + (this.#c << 3)) | 0;
    this.#c = (this.#c << 21) | (this.#c >>> 11);
    this.#c = (this.#c + t) | 0;
    return t >>> 0;
  }

  /** Uniform in [0, 1). */
  float(): number {
    return this.u32() / 4294967296;
  }

  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.float();
  }

  /** Uniform integer in [0, n), without modulo bias. */
  int(n: number): number {
    const limit = Math.floor(4294967296 / n) * n;
    let x = this.u32();
    while (x >= limit) x = this.u32();
    return x % n;
  }

  bool(p = 0.5): boolean {
    return this.float() < p;
  }

  pick<T>(xs: readonly T[]): T {
    return xs[this.int(xs.length)];
  }

  /** Fisher-Yates on a copy. */
  shuffle<T>(xs: readonly T[]): T[] {
    const out = xs.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** Index drawn in proportion to non-negative weights. */
  weighted(weights: ArrayLike<number>): number {
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i];
    let x = this.float() * total;
    for (let i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x < 0) return i;
    }
    return weights.length - 1;
  }

  /** Standard normal (polar method). Not used by the planner: Math.log may differ in the last bit between engines. */
  normal(mean = 0, sd = 1): number {
    for (;;) {
      const u = 2 * this.float() - 1;
      const v = 2 * this.float() - 1;
      const s = u * u + v * v;
      if (s > 0 && s < 1) return mean + sd * u * Math.sqrt((-2 * Math.log(s)) / s);
    }
  }

  exponential(rate = 1): number {
    return -Math.log(1 - this.float()) / rate;
  }
}

/** A fresh 128-bit id from the platform's cryptographic source, as 26 lower-case base32 letters. */
export function freshId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  let bits = 0, acc = 0, out = '';
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(acc >>> (bits - 5)) & 31];
      bits -= 5;
      acc &= (1 << bits) - 1;
    }
  }
  return out + alphabet[(acc << (5 - bits)) & 31];
}
