import { makeNoise, fbm, ridge } from '../noise.ts';
import { clamp, lerp, place, smooth, type Vec3 } from '../math.ts';
import { mix } from '../kit.ts';
import type { BuildScene, Glow } from '../scene.ts';

const TAU = Math.PI * 2;

/** Coral garden under blue water, with a turtle and a shoal. */
export const reef: BuildScene = (k, r, fresh) => {
  const n = makeNoise(r), ground = (x: number, z: number) => fbm(n, x * 0.09, z * 0.09) * 2.6 - 1.3 + smooth(6, 22, Math.hypot(x, z + 10)) * 3.5;
  k.land(80, 90, ground, (_x, _z, y) => mix(0xd9c69a, 0x7fa39a, clamp(y * 0.25 + 0.2)), { softly: true, cz: -14 });
  const pinks = [0xff5d73, 0xff8f3f, 0xf7c33c, 0xc04fd0, 0xff7fb0, 0x53d1b6, 0xef4136];
  for (let i = 0; i < 95; i++) {
    const a = r.float() * TAU, d = 2.8 + Math.sqrt(r.float()) * 19, x = Math.cos(a) * d, z = -9 + Math.sin(a) * d, y = ground(x, z), c = r.pick(pinks), s = r.range(0.6, 1.7);
    if (Math.hypot(x, z - 3) < 3.4) continue;
    const kind = r.int(4);
    if (kind === 0) for (let b = 0; b < 9; b++) { // branching
      const t = r.float() * TAU, l = r.range(0.7, 1.7) * s, o = r.range(0.25, 0.7) * s;
      k.tube([[x, y - 0.1, z], [x + Math.cos(t) * o * 0.6, y + l * 0.55, z + Math.sin(t) * o * 0.6], [x + Math.cos(t) * o * 1.5, y + l, z + Math.sin(t) * o * 1.5]], (q) => lerp(0.13, 0.06, q) * s, { color: c, top: mix(c, 0xffffff, 0.5) }, 5);
    } else if (kind === 1) { k.ball(x, y + 0.25 * s, z, 0.85 * s, { color: c, top: mix(c, 0xffffff, 0.25), vary: 0.25 }, [1, 0.75, 1], 0.06, 9); } // brain
    else if (kind === 2) for (let b = 0; b < 3; b++) k.cyl(x + r.range(-0.4, 0.4), y + (0.4 + b * 0.38) * s, z + r.range(-0.4, 0.4), 0.15 * s, (1.35 - b * 0.28) * s, 0.16, { color: c, top: mix(c, 0xffffff, 0.3) }, 12); // plates
    else for (let b = 0; b < 16; b++) { const t = r.float() * TAU, l = r.range(0.8, 1.9) * s; k.tube([[x, y, z], [x + Math.cos(t) * 0.25, y + l * 0.5, z + Math.sin(t) * 0.25], [x + Math.cos(t) * 0.5, y + l, z + Math.sin(t) * 0.5]], (q) => 0.05 * (1 - q * 0.5), { color: mix(c, 0x1b5a55, 0.4), top: c, sway: 0.35 }, 4); }
  }
  for (let i = 0; i < 26; i++) { // kelp
    const a = r.range(-2.7, -0.4), d = r.range(11, 25), x = Math.cos(a) * d, z = -6 + Math.sin(a) * d, h = r.range(5, 11), y = ground(x, z);
    k.tube(Array.from({ length: 7 }, (_, j) => [x + Math.sin(j * 0.9 + a) * 0.4, y + (h * j) / 6, z] as Vec3), () => 0.06, { color: 0x1c6b45, top: 0x5fae4c, sway: 0.9 }, 4);
    for (let j = 1; j < 13; j++) { const q = j / 13, yy = y + h * q, s = j % 2 ? 1 : -1; k.tri([x, yy, z], [x + s * 0.9, yy + 0.5, z + 0.1], [x, yy + 0.3, z], { color: 0x3b8f4a, sway: 0.9 }, [q, q, q]); }
  }
  for (let i = 0; i < 14; i++) { const x = r.range(-12, 12), z = r.range(-20, -4); k.ball(x, ground(x, z) + 0.1, z, r.range(0.4, 1.6), { color: 0x55707c, top: 0x86a6a4, vary: 0.2 }, [1.2, 0.7, 1], 0.2, 5); }
  const movers = [];
  for (let s = 0; s < 3; s++) {
    const f = fresh(), col = [0xffb52e, 0x36c5ff, 0xff6a6a][s];
    for (let i = 0; i < 34; i++) {
      const x = r.normal() * 1.6, y = r.normal() * 0.7, z = r.normal() * 1.1, q = r.range(0.14, 0.24);
      f.ball(x, y, z, q, { color: mix(col, 0xffffff, 0.35), top: col, gloss: 0.4 }, [1.7, 0.85, 0.4], 0, 4);
      f.tri([x - q * 1.4, y, z], [x - q * 2.5, y + q * 0.9, z], [x - q * 2.5, y - q * 0.9, z], { color: col });
    }
    const R = 6 + s * 2.6, sp = 0.16 - s * 0.03, h = 2.1 + s * 1.2, ph = s * 2.3;
    movers.push({ mesh: f.mesh(), pose: (t: number) => place(Math.cos(t * sp + ph) * R, h + Math.sin(t * 0.5 + s) * 0.4, -10 + Math.sin(t * sp + ph) * R * 0.6, -(t * sp + ph) - Math.PI / 2) });
  }
  const g = fresh(); // turtle
  g.ball(0, 0, 0, 0.9, { color: 0x5a6b36, top: 0xa99a4e, vary: 0.35 }, [1.2, 0.45, 1], 0.03, 7);
  g.ball(1.35, 0.05, 0, 0.3, { color: 0x9aa65c }, [1.3, 0.9, 0.9], 0, 5);
  for (const s of [1, -1]) { g.tri([0.6, 0, s * 0.6], [0.1, 0.15, s * 2.1], [-0.1, 0, s * 0.7], { color: 0x8c9a55 }); g.tri([-0.8, 0, s * 0.5], [-1.5, 0.05, s * 1.0], [-1.05, 0, s * 0.3], { color: 0x8c9a55 }); }
  movers.push({ mesh: g.mesh(), pose: (t: number) => { const a = t * 0.11 + 4.1; return place(Math.cos(a) * 5, 3.4 + Math.sin(t * 0.4) * 0.3, -8.5 + Math.sin(a) * 2.6, -a - Math.PI / 2, 0, Math.sin(t * 1.5) * 0.12); } });
  return {
    sky: { low: 0x04395e, mid: 0x0d83ad, high: 0x7fe3ea, mode: 'water' }, sun: { dir: [0.25, 1, 0.3], color: 0xf2fff2, power: 2.4 }, ambient: { up: 0xa9dbe2, down: 0x6a7f8e, power: 1.0 },
    fog: { color: 0x0b6c96, density: 0.026, toSun: 0.1 }, camera: { eye: [0, 1.9, 3], look: [0, 1.5, -8], fov: 60, sway: [0.7, 0.2, 0.3] }, shadow: 18, movers,
    particles: [{ count: 170, box: [26, 12, 26], speed: [0.05, 0.14, 0.03], wander: 0.4, size: 0.028, color: 0xd8ffff, shape: 'dot' }],
  };
};

/** Late sun on dunes, a camel caravan and a rock arch. */
export const dunes: BuildScene = (k, r) => {
  const n = makeNoise(r);
  const crest = (x: number, z: number) => { const u = x * 0.05 + z * 0.028 + n(x * 0.03, z * 0.03) * 1.1, f = u - Math.floor(u); return (f < 0.72 ? smooth(0, 1, f / 0.72) : 1 - (f - 0.72) / 0.28); };
  const ground = (x: number, z: number) => crest(x, z) * 5.5 * (0.35 + smooth(4, 40, Math.hypot(x, z))) + fbm(n, x * 0.02, z * 0.02) * 7 - 4;
  k.land(260, 190, ground, (x, z, y, s) => mix(mix(0xe9964a, 0xf6bd6a, clamp(y * 0.09 + 0.35)), 0xb5562f, clamp(s * 5)) , { softly: true, cz: -85, vary: 0.035 });
  k.at(-20, ground(-20, -52) - 2, -52, 0.25, 1, () => { // arch
    const pts: Vec3[] = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * 11, Math.sin(a) * 15, Math.sin(a * 2) * 1.2]; });
    k.tube(pts, (t) => 3.6 - Math.sin(t * Math.PI) * 1.7, { color: 0x9c4a2b, top: 0xc3683a, vary: 0.35 }, 7);
  });
  for (let i = 0; i < 6; i++) { // caravan on a ridge
    const x = 1 + i * 5, z = -24 - i * 1.6, y = ground(x, z);
    k.at(x, y, z, 0.35, 1.5, () => {
      const c = { color: mix(0x6b3f24, 0xa8713f, r.float()), vary: 0.12 };
      for (const [a, b] of [[-0.7, 0.25], [-0.7, -0.25], [0.7, 0.25], [0.7, -0.25]]) k.tube([[a, 1.7, b], [a + r.range(-0.15, 0.15), 0.8, b], [a + r.range(-0.3, 0.3), 0, b]], () => 0.1, c, 5);
      k.ball(0, 2, 0, 0.75, c, [1.5, 0.8, 0.75], 0.03, 6); k.ball(0, 2.6, 0, 0.42, c, [1, 1.1, 0.8], 0, 5);
      k.tube([[-1, 2.1, 0], [-1.5, 2, 0], [-1.8, 2.6, 0], [-1.85, 3.1, 0]], () => 0.16, c, 5); k.ball(-2.05, 3.15, 0, 0.2, c, [1.7, 0.9, 0.8], 0, 4);
      const cloth = r.pick([0xd3263a, 0x1f8a8c, 0xf0b323, 0x6b2a86]); k.box(0, 2.35, 0, 1.0, 0.35, 1.25, { color: cloth }, 0, 0.7);
      if (i % 2 === 0) { k.cyl(0.05, 2.8, 0, 0.32, 0.2, 0.9, { color: 0xf2ead8 }, 7); k.ball(0.05, 3.85, 0, 0.22, { color: cloth }, [1, 0.9, 1], 0, 5); }
    });
  }
  for (let i = 0; i < 24; i++) { const x = r.range(-22, 22), z = r.range(-20, -5); for (let j = 0; j < 7; j++) { const a = r.float() * TAU, h = r.range(0.4, 1.0); const y = ground(x, z); k.tri([x - 0.03, y, z], [x + 0.03, y, z], [x + Math.cos(a) * 0.4, y + h, z + Math.sin(a) * 0.4], { color: 0x9a7a35, top: 0xe6c566, sway: 0.12 }, [0, 0, 1]); } }
  return {
    sky: { low: 0xffd08a, mid: 0xf58e6c, high: 0x5b6fb0, sunSize: 1.5, clouds: 0.3, cloudColor: 0xffc9a5 }, sun: { dir: [0.55, 0.2, -0.8], color: 0xffb060, power: 3.1 }, ambient: { up: 0x9a86c8, down: 0xb5673e, power: 0.72 },
    fog: { color: 0xf3a877, density: 0.0055, toSun: 1 }, camera: { eye: [0, ground(0, 6) + 3.6, 8], look: [2, 2.2, -30], fov: 52, sway: [1.2, 0.2, 0.5] }, shadow: 48,
    particles: [{ count: 130, box: [40, 8, 40], speed: [3.2, 0.15, 0.6], wander: 0.4, size: 0.018, color: 0xffe0b0, shape: 'dot' }],
  };
};

/** A snowbound pine wood at dusk with one lit cabin. */
export const pines: BuildScene = (k, r) => {
  const n = makeNoise(r), ground = (x: number, z: number) => fbm(n, x * 0.05, z * 0.05) * 3.4 - 1.7 + smooth(10, 44, Math.abs(x)) * 7;
  k.land(150, 110, ground, (_x, _z, y) => mix(0xb9cdee, 0xffffff, clamp(y * 0.2 + 0.55)), { softly: true, cz: -48, vary: 0.02 });
  const tree = (x: number, z: number, s: number) => k.at(x, ground(x, z) - 0.2, z, r.float() * TAU, s, () => {
    k.cyl(0, 0, 0, 0.3, 0.15, 3, { color: 0x3d2a26 }, 6);
    for (let i = 0; i < 5; i++) { const q = i / 5, R = 2.15 * (1 - q * 0.8), y = 1.2 + i * 1.35; k.cyl(0, y, 0, R, 0, 2.2, { color: 0x12473f, top: 0x2f7a5f, vary: 0.25, sway: 0.03 }, 9); k.cyl(0, y + 0.42, 0, R * 0.8, 0, 1.85, { color: 0xe6effc, vary: 0.08, sway: 0.03 }, 9); }
  });
  for (let i = 0; i < 190; i++) { const x = r.range(-48, 48), z = r.range(-92, -2); if (Math.abs(x + 1.5) < 5.4 + Math.abs(z) * 0.03 || Math.hypot(x - 6, z + 17) < 6.5) continue; tree(x, z, r.range(0.75, 1.7)); }
  const cx = 5.6, cz = -17, cy = ground(cx, cz) - 0.2, glows: Glow[] = [];
  k.at(cx, cy, cz, -0.45, 1, () => { // cabin
    for (let i = 0; i < 9; i++) k.box(0, i * 0.36, 0, 5.2, 0.34, 4, { color: i % 2 ? 0x6b3f2a : 0x7c4b31, vary: 0.15 });
    for (const s of [1, -1]) { k.quad([-3.1, 3.1, s * 2.6], [3.1, 3.1, s * 2.6], [3.1, 5.5, 0], [-3.1, 5.5, 0], { color: 0xf5f9ff }); k.tri([s * 2.6, 3.2, 2], [s * 2.6, 3.2, -2], [s * 2.6, 5.2, 0], { color: 0x6b3f2a }); }
    k.box(1.3, 4, -0.6, 0.8, 2.6, 0.8, { color: 0x8a8590, vary: 0.2 });
    k.box(-1.3, 1.2, 2.02, 1.1, 1.1, 0.06, { color: 0xffc35a, emit: 0.95 }); k.box(1.3, 1.2, 2.02, 1.1, 1.1, 0.06, { color: 0xffc35a, emit: 0.95 }); k.box(0, 0.1, 2.04, 1, 2.1, 0.08, { color: 0x4a2618 });
    k.box(-2.63, 1.2, 0, 0.06, 1.1, 1.1, { color: 0xffc35a, emit: 0.95 });
  });
  const c = Math.cos(-0.45), s = Math.sin(-0.45);
  for (const [lx, lz] of [[-1.3, 2.4], [1.3, 2.4]]) glows.push({ at: [cx + c * lx + s * lz, cy + 1.8, cz - s * lx + c * lz], size: 3.4, color: 0xffa63d, power: 0.4, flicker: 1 });
  for (let i = 0; i < 9; i++) { const z = -4 - i * 1.6, x = -1 + i * 0.55; k.ball(x, ground(x, z) + 0.02, z, 0.24, { color: 0x8ea5d2 }, [0.8, 0.2, 1.3], 0, 4); }
  k.at(-3.6, ground(-3.6, -8) + 0.1, -8, 0.5, 1, () => { k.ball(0, 0.7, 0, 0.85, { color: 0xf4f8ff }, [1, 1, 1], 0.02, 8, true); k.ball(0, 1.9, 0, 0.6, { color: 0xf4f8ff }, [1, 1, 1], 0.02, 8, true); k.ball(0, 2.8, 0, 0.42, { color: 0xf4f8ff }, [1, 1, 1], 0, 8, true); k.cyl(0.38, 2.8, 0.1, 0.08, 0.01, 0.5, { color: 0xff7a1f }, 6); k.cyl(0, 3.1, 0, 0.5, 0.5, 0.08, { color: 0x2b2f45 }, 12); k.cyl(0, 3.15, 0, 0.32, 0.3, 0.5, { color: 0x2b2f45 }, 12); k.cyl(0, 2.35, 0, 0.46, 0.44, 0.2, { color: 0xd12c3e }, 10); });
  return {
    sky: { low: 0xffb7a0, mid: 0x9a8fd6, high: 0x24336f, stars: 0.6, sunSize: 0 }, sun: { dir: [-0.6, 0.35, -0.5], color: 0xffb9a8, power: 1.35 }, ambient: { up: 0x8ea6f0, down: 0x6d7cc0, power: 0.85 },
    fog: { color: 0xb3a6dc, density: 0.0135, toSun: 0.6 }, camera: { eye: [-0.5, ground(0, 4) + 2.4, 5], look: [1.4, 2.6, -14], fov: 52 }, shadow: 34, glows,
    particles: [{ count: 420, box: [26, 14, 26], speed: [0.4, -1.1, 0.2], wander: 0.6, size: 0.04, color: 0xffffff, shape: 'dot' }],
  };
};

/** Bright green rice terraces after rain. */
export const terraces: BuildScene = (k, r) => {
  const n = makeNoise(r), STEP = 1.7;
  const raw = (x: number, z: number) => smooth(-8, -80, z) * 22 + smooth(8, 46, Math.abs(x + 4)) * 17 + (n(x * 0.045, z * 0.045)) * 5.5 - 1;
  const ground = (x: number, z: number) => { const h = raw(x, z) / STEP, i = Math.floor(h), f = h - i; return (i + smooth(0.8, 1, f)) * STEP + (f > 0.68 && f < 0.8 ? 0.22 : 0); };
  k.land(130, 250, ground, (x, z, y, s) => { const f = (raw(x, z) / STEP) % 1; if (s > 0.12) return mix(0x5f5a22, 0x5fa52e, 0.35 + n(x * 0.8, z * 0.8) * 0.6); return (Math.floor(y / STEP) + Math.floor(n(x * 0.05, z * 0.05) * 4)) % 3 === 0 ? mix(0x9adfe2, 0xd6f4e8, f) : mix(0x46b83a, 0xb6e63c, clamp(f * 1.2 + n(x * 0.2, z * 0.2) * 0.4 - 0.2)); }, { cz: -46, vary: 0.05 });
  for (let i = 0; i < 2600; i++) { const x = r.range(-22, 22), z = r.range(-36, 4), h = raw(x, z) / STEP; if (h - Math.floor(h) > 0.66) continue; const y = ground(x, z), a = r.float() * TAU, t = r.range(0.25, 0.6); if ((Math.floor(y / STEP) + Math.floor(n(x * 0.05, z * 0.05) * 4)) % 3 === 0 && r.bool(0.7)) continue; k.tri([x - 0.09, y, z], [x + 0.09, y, z], [x + Math.cos(a) * 0.2, y + t, z + Math.sin(a) * 0.2], { color: 0x2f9a35, top: 0xd4f35a, sway: 0.15 }, [0, 0, 1]); }
  const palm = (x: number, z: number, h: number) => k.at(x, ground(x, z) - 0.2, z, r.float() * TAU, 1, () => {
    const lean = r.range(0.4, 1.6); k.tube(Array.from({ length: 6 }, (_, i) => [lean * (i / 5) ** 2, (h * i) / 5, 0] as Vec3), (t) => 0.24 - t * 0.09, { color: 0x6d5236, top: 0xa08a5c, vary: 0.2, sway: 0.1 }, 6);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, L = r.range(2.6, 3.6); let p: Vec3 = [lean, h, 0]; for (let j = 1; j <= 4; j++) { const q = j / 4, e: Vec3 = [lean + Math.cos(a) * L * q, h + Math.sin(q * 2.5) * 0.9 - q * q * 1.8, Math.sin(a) * L * q], w = 0.5 * (1 - q * 0.8); k.quad([p[0] - Math.sin(a) * 0.4, p[1] - 0.15, p[2] + Math.cos(a) * 0.4], [e[0] - Math.sin(a) * w, e[1] - 0.15, e[2] + Math.cos(a) * w], e, p, { color: 0x1e7a38, vary: 0.2, sway: 0.15 }, [1, 1, 1, 1]); k.quad(p, e, [e[0] + Math.sin(a) * w, e[1] - 0.15, e[2] - Math.cos(a) * w], [p[0] + Math.sin(a) * 0.4, p[1] - 0.15, p[2] - Math.cos(a) * 0.4], { color: 0x4fae3a, vary: 0.2, sway: 0.15 }, [1, 1, 1, 1]); p = e; } }
  });
  for (let i = 0; i < 30; i++) palm(r.bool() ? r.range(-34, -7) : r.range(6, 32), r.range(-60, -7), r.range(5, 9));
  const hut = (x: number, z: number, ry: number) => k.at(x, ground(x, z), z, ry, 1, () => { for (const [a, b] of [[-1.3, -1], [1.3, -1], [1.3, 1], [-1.3, 1]]) k.cyl(a, 0, b, 0.1, 0.1, 2.2, { color: 0x5b3a22 }, 5); k.box(0, 0.8, 0, 3, 0.15, 2.4, { color: 0x8a5a31 }); k.cyl(0, 2.1, 0, 2.6, 0.15, 1.9, { color: 0x9a7437, top: 0xd9b562, vary: 0.25 }, 8); });
  hut(-5.4, -14, 0.4); hut(8, -27, -0.3); hut(-14, -34, 0.9);
  for (let i = 0; i < 4; i++) { const x = r.range(-6, 6), z = r.range(-16, -7), y = ground(x, z); k.at(x, y, z, r.float() * TAU, 0.9, () => { k.box(0, 0.5, 0, 0.42, 0.8, 0.3, { color: r.pick([0xe0364b, 0x2764c9, 0xf7b51d]) }); k.cyl(0.12, 1.45, 0, 0.55, 0.02, 0.36, { color: 0xe9cf8a }, 10); k.box(0, 0, 0, 0.3, 0.55, 0.26, { color: 0x2b3350 }); }); }
  return {
    sky: { low: 0xe6f7ef, mid: 0x9bdcf0, high: 0x3b93da, clouds: 0.72, sunSize: 0.9 }, sun: { dir: [0.5, 0.62, -0.35], color: 0xfff3cf, power: 2.5 }, ambient: { up: 0xb4e2ee, down: 0x5f8a44, power: 0.85 },
    fog: { color: 0xcdeee6, density: 0.0055, toSun: 0.6 }, camera: { eye: [0, ground(0, 6) + 6.2, 9], look: [-1, 5.4, -22], fov: 54, sway: [1.2, 0.3, 0.4] }, shadow: 42,
    particles: [{ count: 40, box: [40, 12, 40], speed: [0.5, 0.1, 0.2], wander: 1.6, size: 0.05, color: 0xffffff, shape: 'petal' }],
  };
};

/** A cave with a still lake, crystals and a hole in the roof. */
export const cavern: BuildScene = (k, r) => {
  const n = makeNoise(r), floor = (x: number, z: number) => -2 + smooth(7, 17, Math.hypot(x * 0.95, z > -13 ? 0 : z + 13)) * 8 + fbm(n, x * 0.16, z * 0.16) * 2;
  k.land(60, 80, floor, (_x, _z, y, s) => mix(mix(0x3c2d5e, 0x6b4d8e, clamp(y * 0.15 + 0.2)), 0x2a1f47, clamp(s * 1.5)), { cz: -13, vary: 0.16 });
  k.land(60, 60, (x, z) => 13 - Math.hypot(x, z > -13 ? 0 : z + 13) * 0.42 + fbm(n, x * 0.13 + 30, z * 0.13) * 4 + (Math.hypot(x - 1.5, z + 17) < 3.4 ? 30 : 0), () => 0x4a3768, { cz: -13, vary: 0.2 });
  for (let i = 0; i < 90; i++) { const a = r.float() * TAU, d = Math.sqrt(r.float()) * 18, x = Math.cos(a) * d, z = -13 + Math.sin(a) * d, L = r.range(0.8, 4.4); if (Math.hypot(x - 1.5, z + 17) < 5 || z > -5) continue; k.cyl(x, 14 - Math.hypot(x, z > -13 ? 0 : z + 13) * 0.42 - L, z, 0.02, r.range(0.25, 0.7), L + 2, { color: 0x8a68b5, top: 0x46335f, vary: 0.2 }, 6); }
  for (let i = 0; i < 40; i++) { const a = r.float() * TAU, d = r.range(9, 17), x = Math.cos(a) * d, z = -13 + Math.sin(a) * d; if (z > -3) continue; k.cyl(x, floor(x, z) - 0.3, z, r.range(0.3, 0.9), 0.05, r.range(0.8, 4), { color: 0x4a3768, top: 0x8f6fb8, vary: 0.2 }, 7); }
  const glows: Glow[] = [], cols = [0x2ff3e0, 0xff4fc3, 0x7a7dff, 0x9dff6a];
  for (let i = 0; i < 22; i++) {
    const a = r.range(-3.5, 0.4), d = r.range(7.6, 13), x = Math.cos(a) * d, z = -13 + Math.sin(a) * d * 0.95, y = floor(x, z), c = cols[Math.floor(i / 5.5)];
    for (let j = 0; j < 7; j++) k.at(x + r.range(-0.6, 0.6), y - 0.2, z + r.range(-0.6, 0.6), r.float() * TAU, 1, () => { const h = r.range(0.8, 3), w = r.range(0.14, 0.34); k.cyl(0, 0, 0, w, w * 0.85, h, { color: c, top: mix(c, 0xffffff, 0.4), emit: 0.5, gloss: 1 }, 6); k.cyl(0, h, 0, w * 0.85, 0, w * 2, { color: mix(c, 0xffffff, 0.5), emit: 0.6, gloss: 1 }, 6); }, r.range(-0.6, 0.6), r.range(-0.6, 0.6));
    glows.push({ at: [x, y + 1.1, z], size: 3.2, color: c, power: 0.28 });
  }
  for (let i = 0; i < 9; i++) glows.push({ at: [1.5 + i * 0.05, 12.5 - i * 1.5, -17 + i * 0.12], size: 5.4 - i * 0.24, color: 0x9fdcff, power: 0.17 - i * 0.012 });
  k.at(-1.6, -0.62, -9.4, 0.7, 1, () => { k.tube([[-1.8, 0.45, 0], [-0.9, 0.08, 0], [0, 0, 0], [0.9, 0.08, 0], [1.8, 0.45, 0]], (t) => 0.12 + Math.sin(t * Math.PI) * 0.4, { color: 0xb5722f, top: 0xe0a04a }, 7); k.box(0, 0.35, 0, 0.28, 0.7, 0.28, { color: 0xffd98a, emit: 0.9 }); });
  glows.push({ at: [-1.6, 0, -9.4], size: 2.4, color: 0xffb648, power: 0.75, flicker: 1 });
  return {
    sky: { low: 0x1a1233, mid: 0x7fc4ff, high: 0xe5f7ff }, sun: { dir: [0.02, 1, 0.1], color: 0xbfe6ff, power: 2 }, ambient: { up: 0x7a62c4, down: 0x25717c, power: 0.8 },
    fog: { color: 0x2c1f56, density: 0.02, toSun: 0 }, camera: { eye: [0, 1.7, 2.4], look: [0, 1.6, -12], fov: 62, sway: [0.5, 0.12, 0.3] }, shadow: 20, glows, exposure: 1.15,
    water: { y: -0.7, color: 0x0d5a78, clear: 0.2, ripple: 0.35, size: 40, cz: -13 }, particles: [{ count: 80, box: [18, 9, 18], speed: [0.03, 0.05, 0.02], wander: 0.8, size: 0.035, color: 0xaef6ff, shape: 'glow' }],
  };
};

/** Northern lights over a frozen lake, snow houses and a sledge. */
export const aurora: BuildScene = (k, r) => {
  const n = makeNoise(r);
  const hills = (x: number, z: number) => smooth(24, 75, Math.hypot(x, z + 18)) * (6 + ridge(n, x * 0.022, z * 0.022) * 34) + fbm(n, x * 0.1, z * 0.1) * 0.6 - 0.45;
  k.land(240, 130, hills, (_x, _z, y, s) => mix(0xdfeeff, 0x3b4a78, clamp(s * 2.2 - 0.25) * clamp(y * 0.2)), { cz: -60, vary: 0.05 });
  const igloo = (x: number, z: number, s: number, ry: number) => k.at(x, 0.05, z, ry, s, () => {
    for (let i = 0; i < 6; i++) { const a0 = (i / 6) * 1.5, a1 = ((i + 1) / 6) * 1.5; k.cyl(0, Math.sin(a0) * 2.4, 0, Math.cos(a0) * 2.6, Math.cos(a1) * 2.6, (Math.sin(a1) - Math.sin(a0)) * 2.4, { color: i % 2 ? 0xf0f7ff : 0xd6e6fb, vary: 0.12 }, 14); }
    k.cyl(0, 2.35, 0, 0.5, 0.1, 0.12, { color: 0xffffff }, 10); k.at(0, 0, 2.5, 0, 1, () => { k.box(0, 0, 0, 1.8, 1.5, 1.6, { color: 0xe4effd, vary: 0.05 }, 0, 0.8); k.box(0, 0, 0.72, 0.95, 1.05, 0.2, { color: 0xffb444, emit: 1 }, 0, 0.75); });
  });
  igloo(4.6, -11, 1.05, -0.5); igloo(-8.4, -20, 1, 0.5); igloo(12, -25, 0.9, -0.7);
  const glows: Glow[] = [{ at: [3.2, 0.8, -7.9], size: 3.6, color: 0xff9d33, power: 0.5, flicker: 1 }, { at: [-7.1, 0.8, -17.3], size: 3.2, color: 0xff9d33, power: 0.45, flicker: 1 }, { at: [10.1, 0.7, -22.6], size: 3, color: 0xff9d33, power: 0.4, flicker: 1 }];
  k.at(-2.5, 0.05, -8.6, 0.9, 1, () => { for (const s of [1, -1]) k.tube([[-1.6, 0.1, s * 0.45], [1.2, 0.1, s * 0.45], [1.7, 0.45, s * 0.45]], () => 0.06, { color: 0xb5793e }, 5); k.box(-0.2, 0.35, 0, 2.6, 0.12, 1, { color: 0x9c6231 }); k.box(-0.5, 0.45, 0, 1.4, 0.6, 0.8, { color: 0xc7343f }); k.box(-1.5, 0.4, 0, 0.1, 1.1, 0.9, { color: 0x9c6231 }); });
  const dog = (x: number, z: number, ry: number, c: number) => k.at(x, 0.05, z, ry, 0.8, () => { const p = { color: c, top: 0xffffff }; for (const [a, b] of [[-0.45, 0.15], [-0.45, -0.15], [0.45, 0.15], [0.45, -0.15]]) k.box(a, 0, b, 0.12, 0.6, 0.12, p); k.ball(0, 0.75, 0, 0.36, p, [1.6, 0.8, 0.75], 0, 5); k.ball(0.68, 1.12, 0, 0.27, p, [1.1, 0.95, 0.9], 0, 5); k.tri([0.55, 1.3, 0.1], [0.72, 1.3, 0.14], [0.62, 1.62, 0.14], p); k.tri([0.55, 1.3, -0.1], [0.72, 1.3, -0.14], [0.62, 1.62, -0.14], p); k.tube([[-0.55, 0.9, 0], [-0.85, 1.25, 0], [-0.6, 1.5, 0]], () => 0.12, p, 5); });
  dog(0.2, -9.4, 0.4, 0x5a6480); dog(1.0, -7.6, -0.3, 0x7a4b35); dog(-0.3, -6.7, 2.2, 0x474d66);
  for (let i = 0; i < 90; i++) { const a = r.range(-3.4, 0.3), d = r.range(26, 42), x = Math.cos(a) * d, z = -18 + Math.sin(a) * d, s = r.range(0.7, 1.4); k.at(x, hills(x, z) - 0.2, z, r.float(), s, () => { for (let i = 0; i < 4; i++) k.cyl(0, 0.5 + i * 1.1, 0, 1.4 * (1 - i * 0.22), 0, 1.8, { color: 0x1c3a52, top: 0xbfd8f0, vary: 0.2 }, 7); }); }
  return {
    sky: { low: 0x1b4f6e, mid: 0x122a5c, high: 0x060b26, stars: 1, aurora: 1.15 }, sun: { dir: [-0.3, 0.7, -0.5], color: 0x7cf7c0, power: 0.75 }, ambient: { up: 0x55b8b0, down: 0x3b4d93, power: 0.7 },
    fog: { color: 0x1c4a68, density: 0.0075, toSun: 0 }, camera: { eye: [0, 2.3, 3.5], look: [0.4, 5.2, -16], fov: 62, sway: [0.6, 0.1, 0.3] }, shadow: 26, glows, exposure: 1.1,
    water: { y: -0.08, color: 0x1a4a70, clear: 0.12, ripple: 0.1, size: 80, cz: -20 }, particles: [{ count: 120, box: [24, 10, 24], speed: [0.2, -0.25, 0], wander: 0.6, size: 0.022, color: 0xe6fbff, shape: 'dot' }],
  };
};

