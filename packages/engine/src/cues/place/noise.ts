import type { Rng } from '../../core/rng.ts';

export type Noise2 = (x: number, y: number) => number;

/** Seeded gradient noise in the plane, about -1 to 1. */
export function makeNoise(rng: Rng): Noise2 {
  const perm = rng.shuffle(Array.from({ length: 256 }, (_, i) => i));
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const grad = (h: number, x: number, y: number) => {
    const a = (h & 15) * (Math.PI / 8);
    return Math.cos(a) * x + Math.sin(a) * y;
  };
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = p[(xi & 255) + p[yi & 255]], b = p[((xi + 1) & 255) + p[yi & 255]];
    const c = p[(xi & 255) + p[(yi + 1) & 255]], d = p[((xi + 1) & 255) + p[(yi + 1) & 255]];
    const top = grad(a, xf, yf) + u * (grad(b, xf - 1, yf) - grad(a, xf, yf));
    const bot = grad(c, xf, yf - 1) + u * (grad(d, xf - 1, yf - 1) - grad(c, xf, yf - 1));
    return 1.5 * (top + v * (bot - top));
  };
}

/** Several octaves of noise stacked. */
export function fbm(n: Noise2, x: number, y: number, octaves = 4): number {
  let s = 0, a = 0.5;
  for (let i = 0; i < octaves; i++) { s += a * n(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; }
  return s;
}

/** Sharp crests, for mountains and cave rock. */
export function ridge(n: Noise2, x: number, y: number, octaves = 4): number {
  let s = 0, a = 0.5;
  for (let i = 0; i < octaves; i++) { const r = 1 - Math.abs(n(x, y)); s += a * r * r; x = x * 2.07 + 3.3; y = y * 2.07 + 8.1; a *= 0.5; }
  return s;
}
