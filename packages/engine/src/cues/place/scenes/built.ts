import { makeNoise, fbm } from '../noise.ts';
import { clamp, place, smooth, type Vec3 } from '../math.ts';
import { mix, type Kit } from '../kit.ts';
import type { Rng } from '../../../core/rng.ts';
import type { BuildScene, Glow } from '../scene.ts';

const TAU = Math.PI * 2;

/** Windows on the front (and sides) of a block, some lit. */
function windows(k: Kit, r: Rng, w: number, h: number, d: number, o: { cols: number; rows: number; lit: number; color: number; dark: number; y0?: number; size?: number }): void {
  const y0 = o.y0 ?? 1.2, cw = w / o.cols, rh = (h - y0) / o.rows, s = o.size ?? 0.55;
  for (let i = 0; i < o.rows; i++) {
    for (let j = 0; j < o.cols; j++) { const on = r.bool(o.lit), x = -w / 2 + cw * (j + 0.5); k.box(x, y0 + rh * i, d / 2, cw * s, rh * 0.6, 0.06, { color: on ? mix(o.color, 0xffffff, r.float() * 0.3) : o.dark, emit: on ? 0.75 : 0, gloss: on ? 0 : 0.7 }); }
    for (const sd of [1, -1]) for (let j = 0; j < 3; j++) { const on = r.bool(o.lit); k.box((sd * w) / 2, y0 + rh * i, -d / 2 + (d / 3) * (j + 0.5), 0.06, rh * 0.6, (d / 3) * s, { color: on ? o.color : o.dark, emit: on ? 0.75 : 0 }); }
  }
}

/** A narrow night street in the rain, full of neon. */
export const city: BuildScene = (k, r) => {
  const neon = [0xff2e7e, 0x18e0ff, 0xffc21a, 0x8b5cff, 0x2bff88, 0xff5638], glows: Glow[] = [];
  k.box(0, -0.2, -40, 7.4, 0.2, 120, { color: 0x1c2033, gloss: 1 });
  for (const s of [1, -1]) k.box(s * 5, -0.2, -40, 2.8, 0.38, 120, { color: 0x3a3f58, gloss: 0.6 });
  for (let i = 0; i < 22; i++) k.box(0, 0.005, -2 - i * 3.6, 0.18, 0.01, 1.7, { color: 0xe9e4c8 });
  for (const s of [1, -1]) for (let i = 0, z = 1; i < 13; i++) {
    const d = r.range(4.4, 7), h = r.range(9, 26), w = 7; z -= d;
    k.at(s * (6.4 + w / 2), 0, z + d / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1, () => {
      k.box(0, 0, 0, d - 0.15, h, w, { color: mix(0x2a2d4d, 0x5b3f66, r.float()), vary: 0.08 });
      windows(k, r, d - 0.4, h, w, { cols: 3, rows: Math.floor(h / 2.4), lit: 0.42, color: r.pick([0xffd27a, 0xffb45e, 0xa9dcff]), dark: 0x161a30, y0: 3.8 });
      const c = r.pick(neon); // shop
      k.box(0, 0.2, w / 2, d * 0.74, 2.4, 0.12, { color: mix(c, 0xffc46a, 0.65), emit: 0.62 }); k.box(0, 2.9, w / 2 + 0.6, d * 0.85, 0.18, 1.3, { color: c, emit: 0.25 });
      for (let q = 0; q < 4; q++) k.box(-d * 0.27 + q * d * 0.18, 0.2, w / 2 + 0.1, 0.08, 2.4, 0.1, { color: 0x23243a });
      if (r.bool(0.85)) { const sh = r.range(3, 6), y = r.range(4, 6), c2 = r.pick(neon); k.box(d * 0.3, y, w / 2 + 0.75, 0.22, sh, 1.2, { color: 0x15172b }); for (let g = 0; g < Math.floor(sh / 1.1); g++) glyph(k, r, d * 0.3 - 0.14, y + 0.3 + g * 1.1, w / 2 + 0.75, c2, 1); }
      if (r.bool(0.7)) { const c3 = r.pick(neon); k.box(0, 3.3, w / 2 + 0.1, d * 0.7, 0.9, 0.14, { color: 0x15172b }); for (let g = 0; g < 3; g++) glyph(k, r, -d * 0.2 + g * d * 0.2, 3.4, w / 2 + 0.2, c3, 0); }
    });
    glows.push({ at: [s * 5.6, 2, z + d / 2], size: 3.6, color: r.pick(neon), power: 0.22 });
  }
  for (let i = 0; i < 8; i++) { const z = -4 - i * 6, y = 6.4 + r.float(); const pts: Vec3[] = Array.from({ length: 9 }, (_, j) => { const u = j / 8; return [-6 + 12 * u, y - Math.sin(u * Math.PI) * 1.1, z]; }); k.tube(pts, () => 0.03, { color: 0x0c0e1c }, 3); for (let j = 1; j < 8; j++) { k.ball(pts[j][0], pts[j][1] - 0.35, z, 0.26, { color: j % 2 ? 0xff4b2e : 0xffb52e, emit: 0.85 }, [1, 1.1, 1], 0, 5); if (i < 4) glows.push({ at: [pts[j][0], pts[j][1] - 0.35, z], size: 0.9, color: 0xff7a2e, power: 0.3 }); } }
  const umb = [0xff2e4c, 0xffd23a, 0x23c8ff, 0xffffff, 0xff7ac8];
  for (let i = 0; i < 13; i++) { const x = r.range(-4.6, 4.6), z = r.range(-30, -6); k.at(x, 0, z, r.float() * TAU, 1, () => { k.box(-0.13, 0, 0, 0.18, 0.85, 0.2, { color: 0x1b1d33 }); k.box(0.13, 0, 0.05, 0.18, 0.85, 0.2, { color: 0x1b1d33 }); k.box(0, 0.8, 0, 0.55, 0.75, 0.3, { color: r.pick([0x4b5a8f, 0x86405f, 0x3d6b66]) }); k.ball(0, 1.72, 0, 0.17, { color: 0xd9a37c }, [1, 1.1, 1], 0, 5); k.cyl(0, 1.95, 0, 0.85, 0.03, 0.4, { color: r.pick(umb), gloss: 0.7, emit: 0.12 }, 10); k.cyl(0, 1.1, 0.2, 0.02, 0.02, 1, { color: 0x111 }, 4); }); }
  return {
    sky: { low: 0x3a2a6b, mid: 0x1b1840, high: 0x070818 }, sun: { dir: [0.1, 0.8, 0.4], color: 0x8a86ff, power: 0.55 }, ambient: { up: 0x7a74d8, down: 0x9a3f7d, power: 0.62 },
    fog: { color: 0x3b2465, density: 0.017, toSun: 0 }, camera: { eye: [-0.8, 1.9, 1.4], look: [0.4, 3.3, -14], fov: 62, sway: [0.5, 0.08, 0.3] }, shadow: 0, glows, exposure: 1.2,
    water: { y: 0.02, color: 0x14162c, clear: 0.55, ripple: 0.42, size: 60, cz: -30 },
    particles: [{ count: 700, box: [16, 12, 22], speed: [0.6, -11, 0.4], wander: 0, size: 0.022, color: 0xbcd0ff, shape: 'streak' }],
  };
};
/** A neon sign: rings, arrows, stars and zigzags rather than letters, so it belongs to no real script. */
function glyph(k: Kit, r: Rng, x: number, y: number, z: number, color: number, side: 0 | 1): void {
  const p = { color: mix(color, 0xffffff, 0.12), emit: 1 };
  const shapes: Vec3[][] = [
    Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * TAU) * 0.36, 0.42 + Math.sin((i / 12) * TAU) * 0.36, 0] as Vec3),
    Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, q = i % 2 ? 0.17 : 0.42; return [Math.cos(a) * q, 0.42 + Math.sin(a) * q, 0] as Vec3; }),
    [[-0.38, 0.1, 0], [-0.13, 0.75, 0], [0.13, 0.1, 0], [0.38, 0.75, 0]], [[-0.36, 0.76, 0], [0, 0.42, 0], [0.36, 0.76, 0]], [[0, 0.8, 0], [0.38, 0.42, 0], [0, 0.04, 0], [-0.38, 0.42, 0], [0, 0.8, 0]],
    [[-0.4, 0.42, 0], [0.4, 0.42, 0], [0.12, 0.72, 0], [0.4, 0.42, 0], [0.12, 0.12, 0]],
  ];
  const s = r.pick(shapes);
  if (side) for (const dx of [0, 0.28]) k.at(x + dx, y, z, Math.PI / 2, 1, () => k.tube(s, () => 0.05, p, 4)); else k.at(x, y, z, 0, 1, () => k.tube(s, () => 0.05, p, 4));
}

/** A tall old library with a fire and drifting dust. */
export const library: BuildScene = (k, r) => {
  const L = 22, spines = [0x8b1e2d, 0x1f4d43, 0xb8862b, 0x24365f, 0x5c2f6b, 0xc65a2a, 0xe2cf9d, 0x33241c], glows: Glow[] = [];
  for (let i = 0; i < 24; i++) k.box(-5.75 + i * 0.5, -0.1, -8, 0.48, 0.1, L + 6, { color: mix(0x7a4424, 0x9c5d31, r.float()), gloss: 0.5 });
  k.box(0, 0.01, -8, 4.6, 0.03, 14, { color: 0x8f1f36 }); k.box(0, 0.03, -8, 3.9, 0.03, 13.2, { color: 0xc98a2b }); k.box(0, 0.05, -8, 3.6, 0.03, 12.8, { color: 0x7c1830 });
  for (const s of [1, -1]) for (let level = 0; level < 2; level++) {
    const y0 = level * 4.9, X = s * (5.6 + level * 0.5);
    k.box(X + s * 0.45, y0, -8, 0.1, 4.7, L, { color: 0x3a1f13 });
    for (let b = 0; b < 8; b++) {
      const z = 2.4 - b * 2.8; k.box(X, y0, z, 0.9, 4.75, 0.22, { color: 0x55301b, vary: 0.1 });
      for (let q = 0; q < 7; q++) {
        const y = y0 + 0.12 + q * 0.66; k.box(X, y - 0.07, z - 1.4, 0.85, 0.07, 2.6, { color: 0x6b3d22 });
        let u = z - 0.2; while (u > z - 2.6) { const w = r.range(0.07, 0.2), h = r.range(0.36, 0.55); if (r.bool(0.94)) k.box(X - s * 0.06, y, u - w / 2, 0.6, h, w * 0.92, { color: r.pick(spines), vary: 0.3, gloss: 0.25 }); u -= w; }
      }
    }
    k.box(X - s * 0.1, y0 + 4.7, -8, 1.3, 0.24, L, { color: 0x6b3d22 });
    if (level === 0) { k.box(X - s * 0.75, 5.9, -8, 0.1, 0.1, L, { color: 0xc8963a, gloss: 1 }); for (let i = 0; i < 44; i++) k.cyl(X - s * 0.75, 4.9, 2.4 - i * 0.5, 0.03, 0.03, 1, { color: 0xc8963a, gloss: 1 }, 4); }
  }
  k.box(0, 0, -19, 14, 11, 0.3, { color: 0x4a2817 });
  k.at(0, 0, -18.6, 0, 1, () => { // window over the fire
    k.box(0, 5, 0, 3.6, 4.2, 0.1, { color: 0xffe2a8, emit: 0.95 }); for (let i = 0; i < 5; i++) k.box(-1.8 + i * 0.9, 5, 0.1, 0.08, 4.2, 0.08, { color: 0x3a1f13 }); for (let i = 0; i < 5; i++) k.box(0, 5 + i * 1.05, 0.1, 3.6, 0.08, 0.08, { color: 0x3a1f13 });
    k.box(0, 0, 0.4, 4.4, 3.4, 0.9, { color: 0x8c7f77, vary: 0.15 }); k.box(0, 0, 0.9, 2.3, 2, 0.1, { color: 0x160b07 }); k.box(0, 3.4, 0.5, 5, 0.25, 1.3, { color: 0x6b3d22 });
    for (let i = 0; i < 9; i++) k.cyl(-0.7 + i * 0.17, 0.2, 1, 0.16, 0, r.range(0.5, 1.2), { color: 0xff5a12, top: 0xffe066, emit: 1, sway: 0.12 }, 5);
    k.cyl(-1.6, 3.65, 0.6, 0.2, 0.12, 0.6, { color: 0x24607a, gloss: 1 }, 9); k.ball(1.5, 4.05, 0.6, 0.38, { color: 0x2c7a8c, top: 0xd9b562, gloss: 0.7 }, [1, 1, 1], 0, 8);
  });
  glows.push({ at: [0, 0.9, -17.2], size: 5, color: 0xff7a22, power: 0.75, flicker: 1 }, { at: [0, 7, -18], size: 7, color: 0xffd58a, power: 0.45 });
  k.at(-2.6, 0, -11.5, 0.7, 1, () => { k.box(0, 0.3, 0, 1.6, 0.6, 1.5, { color: 0x1e5a4a }); k.box(0, 0.4, -0.7, 1.6, 1.9, 0.4, { color: 0x24705c }); for (const s of [1, -1]) k.box(s * 0.85, 0.3, 0, 0.35, 1, 1.5, { color: 0x24705c }); });
  k.at(2.6, 0, -10, -0.4, 1, () => { k.cyl(0, 0, 0, 0.5, 0.12, 0.2, { color: 0x4a2817 }, 8); k.cyl(0, 0.2, 0, 0.09, 0.09, 0.9, { color: 0x4a2817 }, 6); k.cyl(0, 1.1, 0, 0.9, 0.9, 0.08, { color: 0x7a4424, gloss: 0.7 }, 16); for (let i = 0; i < 4; i++) k.box(0.2, 1.18 + i * 0.13, 0.1, 0.65, 0.13, 0.48, { color: spines[i] }, i * 0.4); k.cyl(-0.4, 1.18, 0, 0.08, 0.05, 0.6, { color: 0xc8963a, gloss: 1 }, 6); k.cyl(-0.4, 1.7, 0, 0.42, 0.2, 0.36, { color: 0x3fae76, emit: 0.7 }, 12); });
  glows.push({ at: [2.2, 1.8, -10], size: 2.4, color: 0x8cffb8, power: 0.35 });
  k.at(-5, 0, -4.2, 0, 1, () => { for (const s of [0.3, -0.3]) k.tube([[1.5, 0, s], [0, 4.6, s]], () => 0.05, { color: 0xb5793e }, 5); for (let i = 1; i < 10; i++) k.box(1.5 - i * 0.15, i * 0.46, 0, 0.08, 0.06, 0.62, { color: 0xb5793e }); });
  for (let i = 0; i < 3; i++) { const z = -3 - i * 5.5; k.cyl(0, 8.4, z, 0.03, 0.03, 4, { color: 0x2a1a12 }, 4); k.cyl(0, 8.3, z, 1, 1, 0.1, { color: 0xc8963a, gloss: 1 }, 12); for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU, x = Math.cos(a), zz = z + Math.sin(a); k.ball(x, 8.6, zz, 0.15, { color: 0xffd98a, emit: 1 }, [1, 1.3, 1], 0, 5); glows.push({ at: [x, 8.6, zz], size: 0.9, color: 0xffb84d, power: 0.45, flicker: 1 }); } }
  k.box(0, 11.2, -8, 14, 0.3, L + 6, { color: 0x3a1f13 });
  return {
    sky: { low: 0x2a160d, mid: 0x2a160d, high: 0x2a160d, mode: 'none' }, sun: { dir: [0.1, 0.62, -0.8], color: 0xffcf85, power: 1.1 }, ambient: { up: 0xffc98a, down: 0xa8552c, power: 0.75 },
    fog: { color: 0x54290f, density: 0.02, toSun: 0.6 }, camera: { eye: [0.2, 2.2, 3.6], look: [0, 3.3, -14], fov: 60, sway: [0.6, 0.1, 0.5] }, glows, exposure: 1.1,
    particles: [{ count: 140, box: [10, 8, 18], speed: [0.05, 0.04, 0.03], wander: 0.5, size: 0.022, color: 0xffdf9e, shape: 'glow' }],
  };
};

/** A toy-bright fishing harbour with a lighthouse. */
export const harbour: BuildScene = (k, r, fresh) => {
  const n = makeNoise(r), hill = (x: number, z: number) => -3 + smooth(-20, -46, z + n(x * 0.06, 3) * 6) * 15 + fbm(n, x * 0.07, z * 0.07) * 2;
  k.land(150, 100, hill, (_x, _z, y, s) => (y < 0.8 ? 0xcfb98c : mix(0x5fb04b, 0x7f7a6a, clamp(s * 2.4))), { cz: -70, vary: 0.1 });
  const paints = [0xe8443a, 0xf7b32b, 0x2f8fd0, 0xf4f0e6, 0x3fae76, 0xf28fa8, 0xef7a2f, 0x7a5cc0];
  k.box(0, -2, -19.5, 60, 3, 5, { color: 0x8e8479, vary: 0.1 });
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) {
    const w = 3.5, x = -24 + i * 3.9 + row * 1.7, z = -23 - row * 6.5, y = row ? Math.max(1, hill(x, z) - 0.4) : 1, h = r.range(3.8, 6.6), c = r.pick(paints);
    if (x > 13 && row < 2) continue;
    k.at(x, y, z, 0, 1, () => {
      k.box(0, 0, 0, w, h, 3.6, { color: c, vary: 0.04 });
      for (const s of [1, -1]) k.quad([s * (w / 2 + 0.2), h, 2], [s * (w / 2 + 0.2), h, -2], [0, h + 1.9, -2], [0, h + 1.9, 2], { color: 0xa33a2c, vary: 0.1 });
      k.tri([-w / 2, h, 1.8], [w / 2, h, 1.8], [0, h + 1.8, 1.8], { color: c }); k.box(0.8, h + 0.4, -0.6, 0.5, 1.8, 0.5, { color: 0x9a5a48 });
      for (let a = 0; a < 2; a++) for (let b = 0; b < Math.floor(h / 2); b++) { if (b === 0 && a === 0) { k.box(-0.85, 0, 1.82, 0.9, 1.7, 0.08, { color: mix(c, 0x111122, 0.6) }); continue; } k.box(-0.85 + a * 1.7, 0.7 + b * 1.9, 1.82, 0.95, 1.15, 0.05, { color: 0xffffff }); k.box(-0.85 + a * 1.7, 0.8 + b * 1.9, 1.86, 0.75, 0.95, 0.05, { color: 0x2d4a66, gloss: 1 }); }
    });
  }
  k.at(19, -1, -24, 0, 1, () => { k.cyl(0, 0, 0, 6, 4.4, 2.8, { color: 0x8c8378, vary: 0.25 }, 9); for (let i = 0; i < 6; i++) k.cyl(0, 2.8 + i * 2, 0, 1.9 - i * 0.12, 1.9 - (i + 1) * 0.12, 2, { color: i % 2 ? 0xffffff : 0xe03a36 }, 16, true); k.cyl(0, 14.8, 0, 1.7, 1.7, 0.25, { color: 0x2b3145 }, 14); k.cyl(0, 15, 0, 0.8, 0.8, 1.4, { color: 0xfff2b0, emit: 1 }, 10); k.cyl(0, 16.4, 0, 1.1, 0.05, 1.1, { color: 0xe03a36 }, 12); });
  k.box(-6, 0.35, -7, 2, 0.16, 15, { color: 0xa9794c, vary: 0.2 }); for (let i = 0; i < 8; i++) for (const s of [0.9, -0.9]) k.cyl(-6 + s, -2, -0.4 - i * 2, 0.13, 0.13, 3.1, { color: 0x7a5636 }, 6);
  k.box(-5.6, 0.51, -3.2, 0.9, 0.6, 0.9, { color: 0xd1a15f }); k.box(-6.4, 0.51, -5.2, 0.8, 0.5, 0.8, { color: 0xd1a15f }, 0.4); k.cyl(-6.3, 0.51, -2.4, 0.4, 0.4, 0.7, { color: 0xe8443a }, 10);
  const boat = (f: Kit, c: number, mast: boolean) => {
    const ring = (y: number, w: number, l: number): Vec3[] => [[-l, y, -w * 0.6], [-l, y, w * 0.6], [0, y, w], [l * 0.7, y, w * 0.7], [l * 1.15, y + 0.25, 0], [l * 0.7, y, -w * 0.7], [0, y, -w]];
    const a = ring(-0.45, 0.55, 1.7), b = ring(0.55, 1, 2.1), m = ring(0.28, 0.93, 2.02);
    for (let i = 0; i < 7; i++) { const j = (i + 1) % 7; f.quad(a[i], a[j], m[j], m[i], { color: c }); f.quad(m[i], m[j], b[j], b[i], { color: 0xffffff }); if (i > 0 && i < 6) f.tri([-2, 0.35, -0.6], [m[i][0], 0.35, m[i][2]], [m[j][0], 0.35, m[j][2]], { color: 0xc08a52 }); }
    f.box(-0.7, 0.35, 0, 1.2, 1.2, 1, { color: 0xffffff }); f.box(-0.7, 1.55, 0, 1.5, 0.12, 1.3, { color: c }); f.box(-0.08, 0.95, 0, 0.05, 0.45, 0.8, { color: 0x2d4a66, gloss: 1 });
    if (mast) { f.cyl(0.5, 0.35, 0, 0.07, 0.05, 4.6, { color: 0x8a5f3a }, 6); f.tri([0.55, 4.8, 0], [0.55, 1.3, 0], [2.1, 1.3, 0.25], { color: 0xfff4dc }); f.tri([0.45, 4.6, 0], [-1.8, 1.9, 0.2], [0.45, 1.9, 0], { color: c }); }
  };
  const movers = [[2.2, -9, 0.5, 0xe8443a, 1], [7.6, -13, -0.4, 0x2f8fd0, 1], [-1.6, -14.5, 2.7, 0xf7b32b, 0], [11.5, -8, 2.3, 0x3fae76, 0], [-11, -11, 0.3, 0xef7a2f, 1]].map(([x, z, ry, c, m], i) => { const f = fresh(); boat(f, c, !!m); return { mesh: f.mesh(), pose: (t: number) => place(x, 0.05 + Math.sin(t * 1.1 + i * 2) * 0.09, z, ry + Math.sin(t * 0.3 + i) * 0.08, Math.sin(t * 0.9 + i) * 0.04, Math.sin(t * 1.2 + i * 1.7) * 0.06) }; });
  for (let i = 0; i < 6; i++) { const f = fresh(); f.ball(0, 0, 0, 0.14, { color: 0xffffff }, [2, 0.8, 0.8], 0, 4); f.tri([0.12, 0.03, 0], [-0.1, 0.35, 0.8], [-0.14, 0.03, 0], { color: 0xf3f6fa }); f.tri([0.12, 0.03, 0], [-0.1, 0.35, -0.8], [-0.14, 0.03, 0], { color: 0xf3f6fa }); const R = 5 + i * 1.7, h = 6 + i * 0.9, ph = i * 1.4; movers.push({ mesh: f.mesh(), pose: (t: number) => place(Math.cos(t * 0.35 + ph) * R, h + Math.sin(t * 0.8 + i) * 0.5, -13 + Math.sin(t * 0.35 + ph) * R * 0.6, -(t * 0.35 + ph) - Math.PI / 2, 0.3) }); }
  return {
    sky: { low: 0xd8f1ff, mid: 0x8fd0f5, high: 0x2f7fd6, clouds: 0.6, sunSize: 0.8 }, sun: { dir: [-0.5, 0.6, 0.55], color: 0xfff2d6, power: 2.5 }, ambient: { up: 0xbfe0f7, down: 0x7d9ba8, power: 0.85 },
    fog: { color: 0xc7e6f7, density: 0.0055, toSun: 0.3 }, camera: { eye: [0, 3.1, 4.5], look: [1.2, 3, -16], fov: 56, sway: [0.8, 0.25, 0.3] }, shadow: 34, movers,
    water: { y: 0, color: 0x0f7f9c, clear: 0.12, ripple: 0.9, size: 130, cz: -40 },
  };
};

/** River steps at dawn: temple towers, lamps, marigolds and boats. */
export const ghats: BuildScene = (k, r, fresh) => {
  const glows: Glow[] = [], walls = [0xf2b45a, 0xe98a5b, 0xf6d9a0, 0xd96a4a, 0xe8a7a0, 0xc9d3c0, 0xf0c04a];
  for (let i = 0; i < 16; i++) k.box(0, -1.2 + i * 0.4, -14 - i * 0.85, 90, 0.42, 1.7, { color: i % 2 ? 0xd9a978 : 0xc99566, vary: 0.05 });
  const tower = (x: number, z: number, y: number, s: number, c: number) => k.at(x, y, z, 0, s, () => {
    k.box(0, 0, 0, 3.6, 2.6, 3.6, { color: c }); k.box(0, 0.1, 1.82, 1.1, 1.9, 0.1, { color: 0x4a1d18 }); k.box(0, 2.6, 0, 4.1, 0.3, 4.1, { color: mix(c, 0xffffff, 0.3) });
    for (let i = 0; i < 9; i++) { const q = i / 9, w = 3.3 * Math.pow(1 - q, 0.62); k.box(0, 2.9 + i * 0.85, 0, w, 0.86, w, { color: i % 2 ? c : mix(c, 0xffffff, 0.18) }, 0, 0.93); for (const a of [0, 1, 2, 3]) k.at(0, 2.9 + i * 0.85, 0, (a * Math.PI) / 2, 1, () => k.box(0, 0, w / 2, w * 0.35, 0.6, 0.24, { color: mix(c, 0x6b1e16, 0.35) }, 0, 0.6)); }
    k.ball(0, 10.7, 0, 0.62, { color: 0xffc83a, gloss: 1 }, [1, 0.6, 1], 0, 7); k.cyl(0, 11, 0, 0.09, 0.01, 1.3, { color: 0xffc83a, gloss: 1 }, 6); k.tri([0, 13, 0], [0, 12.2, 0], [1.6, 12.6, 0.2], { color: 0xff5a1a, sway: 0.2 }, [1, 1, 1]);
  });
  for (let i = 0; i < 20; i++) { const x = -38 + i * 4 + r.range(-0.6, 0.6), h = r.range(5, 11), z = -30 - r.range(0, 4); k.at(x, 5, z, 0, 1, () => { k.box(0, 0, 0, 4, h, 5, { color: r.pick(walls), vary: 0.05 }); k.box(0, h, 0, 4.2, 0.3, 5.2, { color: 0xfff0d0 }); for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(h / 2.4); b++) { const on = r.bool(0.35); k.box(-1.25 + a * 1.25, 0.8 + b * 2.3, 2.52, 0.66, 1.2, 0.05, { color: on ? 0xffc85a : 0x5b2f2a, emit: on ? 0.7 : 0 }); } }); }
  tower(-11, -26, 4, 1.15, 0xd9553a); tower(3.5, -27, 4.4, 1.5, 0xe89a3a); tower(15.5, -25.5, 3.6, 1, 0xc8473f); tower(-22, -26, 4, 0.9, 0xeab86a);
  for (let i = 0; i < 26; i++) { const st = r.int(9), x = r.range(-22, 22), y = -0.78 + st * 0.4, z = -13.8 - st * 0.85; k.at(x, y, z, r.float() * TAU, 0.9, () => { const c = r.pick([0xff7a1f, 0xe0264f, 0xffd23a, 0xffffff, 0x1f8a8c, 0x8a2f9a]); k.cyl(0, 0, 0, 0.36, 0.2, 1.25, { color: c }, 7); k.ball(0, 1.45, 0, 0.17, { color: 0x8a5637 }, [1, 1.15, 1], 0, 5); }); }
  for (const [x, z, s] of [[-7, -15.4, 1.7], [7.4, -15.8, 1.8], [12, -17.4, 1.5], [-15, -17, 1.6]]) { k.cyl(x, -0.6 + (-14 - z) * 0.47, z, 0.05, 0.05, 2.7, { color: 0x7a4a28 }, 5); k.cyl(x, 1.9 + (-14 - z) * 0.47, z, s, 0.05, 0.85, { color: r.pick([0xff8a2a, 0xe0264f, 0xf6d23a]), top: 0xffe9c0 }, 12); }
  for (let i = 0; i < 46; i++) { const x = r.normal() * 7, z = r.range(-12.5, -2.6), c = 0xffa21a; k.cyl(x, 0.02, z, 0.2, 0.3, 0.1, { color: 0x3f7a35 }, 8); for (let j = 0; j < 5; j++) k.ball(x + Math.cos(j * 1.26) * 0.15, 0.13, z + Math.sin(j * 1.26) * 0.15, 0.09, { color: j % 2 ? 0xff7a00 : 0xffc400 }, [1, 0.7, 1], 0, 4); k.cyl(x, 0.12, z, 0.06, 0, 0.22, { color: 0xffe27a, emit: 1 }, 5); glows.push({ at: [x, 0.3, z], size: 0.75, color: c, power: 0.6, flicker: 1 }); }
  for (let i = 0; i < 40; i++) { const x = r.range(-24, 24), st = r.int(5); glows.push({ at: [x, -0.5 + st * 0.4, -13.4 - st * 0.85], size: 0.5, color: 0xffa21a, power: 0.6, flicker: 1 }); }
  const movers = [[4, -8, 0.12, 0x1f8a8c], [-5.5, -10, -0.15, 0xd6303f], [12, -11, 0.1, 0xf0b323]].map(([x, z, ry, c], i) => { const f = fresh(); f.tube([[-3, 0.6, 0], [-1.8, 0.12, 0], [0, 0, 0], [1.8, 0.12, 0], [3, 0.7, 0]], (t) => 0.1 + Math.sin(t * Math.PI) * 0.55, { color: c, top: mix(c, 0xffffff, 0.3) }, 8); f.box(0, 0.42, 0, 3.4, 0.1, 0.9, { color: 0xb5793e }); for (const q of [-0.7, 0.5]) { f.cyl(q, 0.5, 0, 0.26, 0.17, 0.8, { color: q < 0 ? 0xffffff : 0xff8a2a }, 6); f.ball(q, 1.45, 0, 0.16, { color: 0x8a5637 }, [1, 1.1, 1], 0, 5); } f.tube([[1, 1.1, 0.3], [2.3, -0.2, 1.8]], () => 0.04, { color: 0x7a4a28 }, 4); return { mesh: f.mesh(), pose: (t: number) => place(x + Math.sin(t * 0.07 + i) * 1.6, 0.06 + Math.sin(t + i) * 0.05, z, ry, 0, Math.sin(t * 0.9 + i * 2) * 0.03) }; });
  return {
    sky: { low: 0xffc27a, mid: 0xf98f8f, high: 0x7a72c9, clouds: 0.35, cloudColor: 0xffc0a8, sunSize: 0 }, sun: { dir: [0.75, 0.32, 0.55], color: 0xffb36a, power: 2.5 }, ambient: { up: 0xc79ad0, down: 0xd0805a, power: 0.8 },
    fog: { color: 0xf9b08a, density: 0.0085, toSun: 0.8 }, camera: { eye: [0, 2.4, 3.5], look: [0.4, 4.6, -16], fov: 58, sway: [0.9, 0.15, 0.3] }, shadow: 36, glows, movers,
    water: { y: 0, color: 0x7a5a5e, clear: 0.05, ripple: 0.55, size: 90, cz: -20 }, particles: [{ count: 60, box: [30, 10, 24], speed: [0.35, -0.2, 0.1], wander: 0.8, size: 0.07, color: 0xffa21a, shape: 'petal' }],
  };
};
