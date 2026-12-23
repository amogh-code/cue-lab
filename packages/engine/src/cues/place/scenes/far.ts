import { makeNoise, fbm, ridge } from '../noise.ts';
import { clamp, lerp, place, smooth, type Vec3 } from '../math.ts';
import { mix } from '../kit.ts';
import type { BuildScene, Glow } from '../scene.ts';

const TAU = Math.PI * 2;

/** A small base on Mars with a greenhouse and a rover. */
export const mars: BuildScene = (k, r, fresh) => {
  const n = makeNoise(r), craters = Array.from({ length: 9 }, () => [r.range(-60, 60), r.range(-90, -20), r.range(4, 11)] as Vec3);
  const ground = (x: number, z: number) => { let h = fbm(n, x * 0.03, z * 0.03) * 3 - 1.5 + smooth(45, 100, Math.hypot(x, z + 20)) * ridge(n, x * 0.02, z * 0.02) * 40; for (const [a, b, c] of craters) { const d = Math.hypot(x - a, z - b) / c; if (d < 1.6) h += d < 1 ? (d * d - 1) * c * 0.28 + 0.5 : 0.5 * smooth(1.6, 1, d); } return h * smooth(5, 13, Math.hypot(x - 1, z + 13)); };
  k.land(240, 170, ground, (x, z, y, s) => mix(mix(0xc4522d, 0xe58a4e, n(x * 0.07, z * 0.07)), 0x7a2c20, clamp(s * 2.2 + y * 0.004)), { cz: -70, vary: 0.07 });
  for (let i = 0; i < 170; i++) { const x = r.range(-40, 40), z = r.range(-60, 3), s = Math.pow(r.float(), 3) * 1.8 + 0.12; if (Math.hypot(x - 1, z + 13) < 10 && s > 0.4) continue; k.ball(x, ground(x, z) + s * 0.2, z, s, { color: mix(0x8f3a26, 0xb9603c, r.float()), vary: 0.25 }, [1.2, 0.75, 1], 0.2, 4); }
  const glows: Glow[] = [];
  const dome = (x: number, z: number, s: number, green: boolean) => k.at(x, ground(x, z), z, r.range(-0.3, 0.3), s, () => {
    k.cyl(0, 0, 0, 3.3, 3.2, 0.5, { color: 0xdfe3ea }, 18); const R = 3;
    if (green) { for (let i = 0; i < 36; i++) { const a = r.float() * TAU, d = Math.sqrt(r.float()) * 2.4; k.ball(Math.cos(a) * d, 0.7 + r.float() * 0.7, Math.sin(a) * d, r.range(0.3, 0.6), { color: r.pick([0x3fbf4a, 0x7fdc4a, 0x1f9a55]), emit: 0.3, vary: 0.3 }, [1, 1, 1], 0.15, 4); }
      for (let j = 0; j < 12; j++) { const a = (j / 12) * TAU; k.tube(Array.from({ length: 7 }, (_, i) => { const q = (i / 6) * Math.PI / 2; return [Math.cos(q) * Math.cos(a) * R, 0.45 + Math.sin(q) * R, Math.cos(q) * Math.sin(a) * R] as Vec3; }), () => 0.05, { color: 0xffffff }, 4); }
      for (const q of [0.35, 0.8]) k.tube(Array.from({ length: 25 }, (_, i) => [Math.cos(q) * Math.cos((i / 24) * TAU) * R, 0.45 + Math.sin(q) * R, Math.cos(q) * Math.sin((i / 24) * TAU) * R] as Vec3), () => 0.05, { color: 0xffffff }, 4);
    } else { for (let i = 0; i < 6; i++) { const a0 = (i / 6) * Math.PI / 2, a1 = ((i + 1) / 6) * Math.PI / 2; k.cyl(0, 0.45 + Math.sin(a0) * R, 0, Math.cos(a0) * R, Math.cos(a1) * R, (Math.sin(a1) - Math.sin(a0)) * R, { color: 0xf2f4f8, gloss: 0.4 }, 20, true); } for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.55; k.box(Math.cos(a) * 2.85, 1, Math.sin(a) * 2.85, 0.75, 0.62, 0.2, { color: 0xffd27a, emit: 0.95 }, Math.PI / 2 - a, 0.9); } }
  });
  dome(5.4, -15, 1.15, true); dome(-4.8, -17, 1.25, false); dome(0.8, -23.5, 0.95, false);
  glows.push({ at: [5.4, 2, -15], size: 6, color: 0x7dff6a, power: 0.2 }, { at: [-4.8, 1.7, -13], size: 3.5, color: 0xffb64a, power: 0.25 });
  k.tube([[-1.2, 0.7, -17], [1, 0.8, -16.4], [2.4, 0.7, -15.4]], () => 0.62, { color: 0xe6e9ef, vary: 0.06 }, 10);
  k.at(12.5, ground(12.5, -24), -24, 0.2, 1, () => { k.cyl(0, 1.2, 0, 1, 1, 8, { color: 0xf4f6fa, gloss: 0.5 }, 14, true); k.cyl(0, 9.2, 0, 1, 0, 2.4, { color: 0xe23b2e }, 14, true); for (let i = 0; i < 3; i++) k.at(0, 0, 0, (i * TAU) / 3, 1, () => k.tri([0.9, 3.6, 0], [2.4, 0, 0], [0.9, 1.2, 0], { color: 0xe23b2e })); k.ball(0, 6.4, 0.85, 0.42, { color: 0x3fc3ff, emit: 0.4, gloss: 1 }, [1, 1, 0.4], 0, 6); });
  for (let i = 0; i < 6; i++) k.at(-12 + (i % 3) * 3.4, ground(-12, -11) + 0.2, -10 - Math.floor(i / 3) * 3.8, 0.4, 1, () => { k.cyl(0, 0, 0, 0.08, 0.08, 1.2, { color: 0xcfd4dd }, 5); k.at(0, 1.25, 0, 0, 1, () => { k.box(0, 0, 0, 2.7, 0.08, 1.6, { color: 0x1d3f9e, gloss: 1 }); for (let q = 0; q < 5; q++) k.box(-1.08 + q * 0.54, 0.085, 0, 0.03, 0.01, 1.6, { color: 0xbcd0ff }); }, 0.5); });
  const f = fresh(); f.box(0, 0.6, 0, 2.2, 0.55, 1.3, { color: 0xf2f4f8 }); f.box(0.35, 1.15, 0, 0.9, 0.5, 1.1, { color: 0x3fc3ff, gloss: 1, emit: 0.15 }); f.cyl(-0.8, 1.15, 0, 0.05, 0.05, 1.2, { color: 0xcfd4dd }, 5); f.cyl(-0.8, 2.3, 0, 0.1, 0.42, 0.24, { color: 0xffffff }, 10); for (const a of [-0.85, 0, 0.85]) for (const b of [0.8, -0.8]) f.at(a, 0.42, b, 0, 1, () => f.cyl(0, -0.15, 0, 0.42, 0.42, 0.3, { color: 0x3b2c33, vary: 0.2 }, 9), Math.PI / 2);
  return {
    sky: { low: 0xf7c79a, mid: 0xd98a62, high: 0x7a4a52, sunSize: 0.7, stars: 0.12 }, sun: { dir: [-0.65, 0.4, 0.3], color: 0xffe3c0, power: 2.5 }, ambient: { up: 0xe0a080, down: 0x9a4a35, power: 0.65 },
    fog: { color: 0xe6a273, density: 0.0085, toSun: 0.3 }, camera: { eye: [-0.4, 3.1, 3.5], look: [1.2, 2.9, -15], fov: 58, sway: [0.8, 0.2, 0.4] }, shadow: 32, glows,
    movers: [{ mesh: f.mesh(), pose: (t: number) => { const a = t * 0.13 + 1.3, x = 0.6 + Math.cos(a) * 3.8, z = -8.4 + Math.sin(a) * 1.9; return place(x, ground(x, z) + 0.02, z, -a - Math.PI / 2, 0, Math.sin(t * 5) * 0.012); } }],
    particles: [{ count: 130, box: [36, 9, 30], speed: [1.6, 0.05, 0.3], wander: 0.4, size: 0.02, color: 0xffc090, shape: 'dot' }],
  };
};

/** Cherry orchard in full bloom, red bridge, still stream. */
export const orchard: BuildScene = (k, r) => {
  const n = makeNoise(r), stream = (z: number) => Math.sin(z * 0.11) * 3 + 0.6, ground = (x: number, z: number) => fbm(n, x * 0.06, z * 0.06) * 1.7 + 0.25 - smooth(3.6, 1.6, Math.abs(x - stream(z))) * 1.9 + smooth(16, 60, Math.abs(x)) * 7 + smooth(-35, -90, z) * 8;
  k.land(140, 130, ground, (x, z, y) => (y < 0.12 ? 0x9b8a63 : mix(mix(0x5fae3f, 0xa5d653, n(x * 0.14, z * 0.14)), 0xffc4dc, clamp(n(x * 0.5, z * 0.5) * 2.4 - 1.35))), { cz: -42, vary: 0.05 });
  const tree = (x: number, z: number, s: number) => k.at(x, ground(x, z) - 0.15, z, r.float() * TAU, s, () => {
    const p = { color: 0x4a2f33, vary: 0.2 }; k.tube([[0, 0, 0], [0.25, 1.2, 0.1], [0.05, 2.3, 0]], (t) => 0.36 - t * 0.12, p, 7);
    const c = r.pick([0xffa9cf, 0xffc3dd, 0xff8fc0, 0xffdcea]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + r.float(), d = r.range(1.1, 2.1), h = r.range(3, 4.4); k.tube([[0.05, 2.1, 0], [Math.cos(a) * d * 0.5, 2.9, Math.sin(a) * d * 0.5], [Math.cos(a) * d, h, Math.sin(a) * d]], (t) => 0.17 - t * 0.09, p, 5); for (let j = 0; j < 3; j++) k.ball(Math.cos(a) * d + r.range(-0.6, 0.6), h + r.range(-0.1, 0.8), Math.sin(a) * d + r.range(-0.6, 0.6), r.range(0.75, 1.25), { color: mix(c, 0xd9559b, 0.3), top: mix(c, 0xffffff, 0.35), vary: 0.22, sway: 0.05 }, [1.15, 0.8, 1.15], 0.13, 5); }
    k.ball(0, 4.6, 0, 1.4, { color: c, top: 0xffffff, vary: 0.22, sway: 0.05 }, [1.2, 0.8, 1.2], 0.14, 6);
  });
  for (let i = 0; i < 100; i++) { const x = r.range(-38, 38), z = r.range(-70, -3); if (Math.abs(x - stream(z)) < 4.1 || Math.hypot(x, z) < 6) continue; tree(x, z, r.range(0.8, 1.35)); }
  const bz = -13, bx = stream(bz), arc = (u: number) => 0.75 + Math.sin(u * Math.PI) * 1.35; // bridge
  k.at(bx, 0, bz, 0.12, 1, () => { for (let i = 0; i < 18; i++) { const u = (i + 0.5) / 18; k.at(-4 + u * 8, arc(u), 0, 0, 1, () => k.box(0, 0, 0, 0.42, 0.12, 2.2, { color: 0xb8322b, vary: 0.12 }), 0, Math.cos(u * Math.PI) * 0.5); } for (const s of [1, -1]) { for (const h of [0.55, 1.05]) k.tube(Array.from({ length: 15 }, (_, i) => [-4 + (i / 14) * 8, arc(i / 14) + h, s * 1.08] as Vec3), () => 0.075, { color: 0xe23c30 }, 5); for (let i = 0; i < 9; i++) { const u = i / 8; k.cyl(-4 + u * 8, arc(u), s * 1.08, 0.09, 0.09, 1.3, { color: 0xe23c30 }, 6); k.ball(-4 + u * 8, arc(u) + 1.36, s * 1.08, 0.13, { color: 0xffc83a }, [1, 1, 1], 0, 4); } } });
  const lamp = (x: number, z: number) => k.at(x, ground(x, z), z, 0.2, 1, () => { const p = { color: 0xb5b3ad, vary: 0.15 }; k.box(0, 0, 0, 0.9, 0.25, 0.9, p); k.cyl(0, 0.25, 0, 0.2, 0.16, 1.1, p, 7); k.box(0, 1.35, 0, 0.8, 0.14, 0.8, p); k.box(0, 1.49, 0, 0.5, 0.48, 0.5, { color: 0xffcf7a, emit: 0.7 }); k.cyl(0, 1.97, 0, 0.82, 0.1, 0.5, p, 4); k.ball(0, 2.52, 0, 0.12, p, [1, 1.2, 1], 0, 4); });
  lamp(-3.7, -7.5); lamp(5.6, -9);
  for (let i = 0; i < 20; i++) { const z = r.range(-26, -2), x = stream(z) + (r.bool() ? 1 : -1) * r.range(2.4, 3.2); k.ball(x, -0.15, z, r.range(0.25, 0.7), { color: 0x9a9a94, top: 0xc5c7ba, vary: 0.2 }, [1.2, 0.7, 1], 0.15, 5); }
  return {
    sky: { low: 0xfff0f2, mid: 0xbfe3fb, high: 0x6fb1ea, clouds: 0.5, sunSize: 0.8 }, sun: { dir: [0.45, 0.6, 0.35], color: 0xfff0da, power: 2.2 }, ambient: { up: 0xd6dcf8, down: 0xc58fa0, power: 0.95 },
    fog: { color: 0xfadbe6, density: 0.0105, toSun: 0.3 }, camera: { eye: [0.4, 2.2, 1.6], look: [0.7, 2.7, -14], fov: 58, sway: [0.7, 0.15, 0.3] }, shadow: 30,
    water: { y: -0.35, color: 0x3a8f8f, clear: 0.2, ripple: 0.4, size: 90, cz: -30 }, particles: [{ count: 260, box: [24, 10, 24], speed: [0.7, -0.75, 0.25], wander: 0.9, size: 0.065, color: 0xffc2dc, shape: 'petal' }],
  };
};

/** Outside a space station, a ringed planet filling the view. */
export const orbit: BuildScene = (k, r, fresh) => {
  const n = makeNoise(r), glows: Glow[] = [];
  const R = 62, cx = -28, cy = -30, cz = -150, bands = [0xd98f5e, 0xa14a3a, 0xe8b880, 0x7c3340, 0xc9704a, 0xf0d2a4]; // planet
  k.at(cx, cy, cz, 0, 1, () => {
    for (let i = 0; i < 90; i++) for (let j = 0; j < 90; j++) {
      const P = (a: number, b: number): Vec3 => { const p = (a / 90) * Math.PI, t = (b / 90) * TAU; return [Math.sin(p) * Math.cos(t) * R, Math.cos(p) * R, Math.sin(p) * Math.sin(t) * R]; };
      const q = (i / 90) * 17 + fbm(n, 40 + Math.cos((j / 90) * TAU) * 5, i * 0.12 + Math.sin((j / 90) * TAU) * 5) * 1.6, b = Math.floor(q), c = mix(bands[((b % 6) + 6) % 6], bands[(((b + 1) % 6) + 6) % 6], q - b), a = P(i, j), e = P(i, j + 1), f = P(i + 1, j + 1), g = P(i + 1, j), N = (v: Vec3): Vec3 => [v[0] / R, v[1] / R, v[2] / R];
      k.tri(a, e, f, { color: c }, [0, 0, 0], [N(a), N(e), N(f)]); k.tri(a, f, g, { color: c }, [0, 0, 0], [N(a), N(f), N(g)]);
    }
    k.at(0, 0, 0, 0.3, 1, () => { for (let i = 0; i < 26; i++) { if (i === 15 || i === 16) continue; const a = 78 + i * 2.2, c = mix(0x9c6a5a, 0xf2d8b0, r.float()); for (let j = 0; j < 96; j++) { const t0 = (j / 96) * TAU, t1 = ((j + 1) / 96) * TAU; k.quad([Math.cos(t0) * a, 0, Math.sin(t0) * a], [Math.cos(t1) * a, 0, Math.sin(t1) * a], [Math.cos(t1) * (a + 2.25), 0, Math.sin(t1) * (a + 2.25)], [Math.cos(t0) * (a + 2.25), 0, Math.sin(t0) * (a + 2.25)], { color: c, emit: 0.1 + r.float() * 0.05 }); } } }, 0.32, 0.22);
  });
  k.ball(58, 34, -170, 8, { color: 0xb9c3d6, vary: 0.2 }, [1, 1, 1], 0.02, 12); k.ball(24, 40, -190, 3.4, { color: 0x7fd0c9, vary: 0.2 }, [1, 1, 1], 0.02, 9);
  const wheel = fresh(); // station
  for (let j = 0; j < 32; j++) { const a0 = (j / 32) * TAU, a1 = ((j + 1) / 32) * TAU; wheel.tube([[Math.cos(a0) * 5.4, Math.sin(a0) * 5.4, 0], [Math.cos(a1) * 5.4, Math.sin(a1) * 5.4, 0]], () => 0.75, { color: j % 4 ? 0xeef1f7 : 0xff7f3f, vary: 0.05, gloss: 0.4 }, 9); if (j % 2) wheel.at(Math.cos(a0) * 5.4, Math.sin(a0) * 5.4, 0.74, 0, 1, () => wheel.box(0, -0.15, 0, 0.42, 0.3, 0.08, { color: 0xffdf8a, emit: 1 })); }
  for (let j = 0; j < 4; j++) { const a = (j / 4) * TAU + 0.4; wheel.tube([[0, 0, 0], [Math.cos(a) * 5, Math.sin(a) * 5, 0]], () => 0.28, { color: 0xcdd4e2, gloss: 0.4 }, 7); }
  wheel.at(0, 0, 0, 0, 1, () => wheel.cyl(0, -1.7, 0, 1.25, 1.25, 3.4, { color: 0xf6f7fb, gloss: 0.5 }, 14, true), Math.PI / 2); wheel.at(0, 0, 1.7, 0, 1, () => wheel.cyl(0, 0, 0, 1.25, 0.5, 0.9, { color: 0x2fb7d6, emit: 0.35, gloss: 1 }, 14, true), Math.PI / 2);
  const arm = fresh(); for (const s of [1, -1]) { arm.tube([[0, 0, 0], [s * 7, 0, 0]], () => 0.14, { color: 0xcdd4e2 }, 6); for (const q of [1, -1]) for (let i = 0; i < 5; i++) { arm.box(s * (3 + i * 1.05), q * 1.6 - 1.15, 0, 0.98, 2.3, 0.06, { color: 0x2448b8, gloss: 1, vary: 0.2 }); arm.box(s * (3 + i * 1.05), q * 1.6 - 0.02, 0.04, 0.98, 0.04, 0.02, { color: 0xd8b45a }); } } arm.box(0, -0.6, 0, 1.2, 1.2, 2.4, { color: 0xd8b45a, gloss: 0.7, vary: 0.2 });
  const astro = fresh(); { const w = { color: 0xf4f6fb }, o = { color: 0xff7a35 }; astro.ball(0, 0.75, 0, 0.42, w, [1, 1, 1], 0, 8, true); astro.ball(0, 0.78, 0.17, 0.33, { color: 0xffb23f, gloss: 1, emit: 0.2 }, [1, 0.85, 0.9], 0, 7, true); astro.box(0, -0.3, 0, 0.78, 0.85, 0.5, w, 0, 0.85); astro.box(0, -0.25, -0.4, 0.7, 0.9, 0.34, o); for (const s of [1, -1]) { astro.tube([[s * 0.38, 0.35, 0], [s * 0.8, 0.15, 0.25], [s * 1.05, 0.5, 0.5]], () => 0.15, w, 6); astro.tube([[s * 0.2, -0.3, 0], [s * 0.3, -0.85, 0.2], [s * 0.35, -1.35, 0]], () => 0.18, w, 6); astro.ball(s * 0.36, -1.45, 0.05, 0.2, o, [1, 0.8, 1.4], 0, 4); } }
  for (let i = 0; i < 90; i++) { const a = r.range(-0.2, 1.6), d = r.range(24, 50); k.ball(8 + Math.cos(a) * d * 0.8 - 6, -9 + r.normal() * 2.4 + a * 3, -34 - Math.sin(a) * d * 0.5, Math.pow(r.float(), 3) * 1.8 + 0.12, { color: mix(0x7d6a66, 0xa89a94, r.float()), vary: 0.25 }, [1.2, 0.9, 1], 0.24, 4); }
  return {
    sky: { low: 0x0b0a2a, mid: 0x0d0a2e, high: 0x140a35, stars: 1.3, mode: 'space' }, sun: { dir: [0.75, 0.42, 0.55], color: 0xfff1dc, power: 3 }, ambient: { up: 0x4a4fa8, down: 0x6a3f63, power: 0.32 },
    fog: { color: 0x0b0a2a, density: 0.00001, toSun: 0 }, camera: { eye: [0, 0, 5], look: [0.5, 0, -20], fov: 56, sway: [0.8, 0.5, 0.4], period: 34 }, glows,
    movers: [{ mesh: wheel.mesh(), pose: (t: number) => place(5.5, 1.4, -19, -0.6, 0.15, t * 0.16) }, { mesh: arm.mesh(), pose: () => place(5.5 + 1.9, 1.05, -21.6, -0.6, 0.15, 0.2) }, { mesh: astro.mesh(), pose: (t: number) => place(-2.7 + Math.sin(t * 0.2) * 0.5, -0.3 + Math.sin(t * 0.33) * 0.4, -6.5, 0.45 + Math.sin(t * 0.17) * 0.5, Math.sin(t * 0.23) * 0.3, 0.25 + Math.sin(t * 0.19) * 0.3) }],
    particles: [{ count: 60, box: [30, 18, 30], speed: [0.1, 0.02, 0.15], wander: 0.2, size: 0.018, color: 0xffffff, shape: 'glow' }],
  };
};

/** A night wood of giant glowing mushrooms. */
export const fungi: BuildScene = (k, r) => {
  const n = makeNoise(r), ground = (x: number, z: number) => fbm(n, x * 0.09, z * 0.09) * 2.4 - 1.2 + smooth(10, 32, Math.hypot(x, z + 10)) * 3, glows: Glow[] = [];
  k.land(90, 90, ground, (x, z) => mix(0x12463c, 0x1f7a52, n(x * 0.2, z * 0.2)), { cz: -22, vary: 0.14 });
  const cols: [number, number][] = [[0xff3f7f, 0xffb3cf], [0x2fd8ff, 0xd3f8ff], [0xffa52e, 0xffe7b0], [0xa45cff, 0xe5caff], [0x3dff9a, 0xd6ffe6]];
  const cap = (x: number, z: number, h: number, R: number, [c, l]: [number, number]) => k.at(x, ground(x, z) - 0.2, z, r.float() * TAU, 1, () => {
    const b = r.range(-0.5, 0.5) * h * 0.2; k.tube([[0, 0, 0], [b, h * 0.5, b * 0.5], [b * 0.6, h, 0]], (t) => lerp(0.24, 0.14, t) * R, { color: 0x6a7fa0, top: mix(l, 0xffffff, 0.3), emit: 0.12, sway: 0.03 }, 9);
    k.at(b * 0.6, h, 0, 0, 1, () => {
      const prof: [number, number][] = [[1, 0], [1.02, 0.1], [0.92, 0.32], [0.7, 0.55], [0.38, 0.7], [0, 0.76]];
      for (let i = 0; i < 5; i++) k.cyl(0, prof[i][1] * R, 0, prof[i][0] * R, prof[i + 1][0] * R, (prof[i + 1][1] - prof[i][1]) * R, { color: mix(c, 0xffffff, i * 0.04), emit: 0.32, gloss: 0.5 }, 18, true);
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; k.tri([Math.cos(a) * R * 0.16, -0.02, Math.sin(a) * R * 0.16], [Math.cos(a) * R * 0.98, 0.02, Math.sin(a) * R * 0.98], [Math.cos(a) * R * 0.3, -R * 0.2, Math.sin(a) * R * 0.3], { color: l, emit: 0.9 }); }
      k.cyl(0, -0.03, 0, R * 0.98, R * 0.98, 0.03, { color: l, emit: 0.7 }, 18);
      for (let i = 0; i < 9; i++) { const a = r.float() * TAU, q = r.range(0.25, 0.8), y = Math.sqrt(1 - q * q) * 0.76; k.ball(Math.cos(a) * q * R, y * R, Math.sin(a) * q * R, R * r.range(0.06, 0.13), { color: 0xffffff, emit: 0.6 }, [1, 0.6, 1], 0, 5); }
    });
    glows.push({ at: [x + b * 0.6, ground(x, z) + h - R * 0.25, z], size: R * 2.1, color: c, power: 0.3 });
  });
  for (const [x, z, h, R, c] of [[-4.6, -9, 5.6, 2.7, 0], [4.8, -11, 7.4, 3.3, 1], [-0.6, -17, 9.4, 4.2, 3], [-11, -17, 7.6, 3.3, 2], [11.5, -18, 6.4, 3, 0], [2.4, -6.4, 2.1, 0.95, 2], [-2.1, -5.6, 1.4, 0.65, 4], [16, -29, 11, 4.6, 4], [-18, -30, 11, 5, 1]]) cap(x, z, h, R, cols[c]);
  for (let i = 0; i < 75; i++) { const x = r.range(-17, 17), z = r.range(-26, -2); if (Math.abs(x) < 1.1 && z > -6) continue; cap(x, z, r.range(0.35, 1.3), r.range(0.16, 0.5), r.pick(cols)); }
  for (let i = 0; i < 26; i++) { const x = r.range(-34, 34), z = r.range(-46, -14); if (Math.abs(x) < 6) continue; k.tube([[x, -1, z], [x + r.range(-0.8, 0.8), 9, z], [x + r.range(-2, 2), 22, z]], (t) => lerp(1.1, 0.5, t), { color: 0x0d2a33, vary: 0.2 }, 7); }
  for (let i = 0; i < 500; i++) { const x = r.range(-15, 15), z = r.range(-22, 1), y = ground(x, z), h = r.range(0.25, 0.8), a = r.float() * TAU; k.tri([x - 0.06, y, z], [x + 0.06, y, z], [x + Math.cos(a) * 0.25, y + h, z + Math.sin(a) * 0.25], { color: 0x16604a, top: 0x4fffc0, sway: 0.12 }, [0, 0, 1]); }
  return {
    sky: { low: 0x0f4a55, mid: 0x0b2145, high: 0x060a24, stars: 0.6 }, sun: { dir: [-0.3, 0.8, 0.2], color: 0x79b9ff, power: 0.8 }, ambient: { up: 0x3f7ab8, down: 0x2b7a66, power: 0.75 },
    fog: { color: 0x0e4650, density: 0.024, toSun: 0 }, camera: { eye: [0, 1.8, 2.6], look: [0, 3.8, -11], fov: 62, sway: [0.6, 0.12, 0.3] }, shadow: 20, glows, exposure: 1.2,
    particles: [{ count: 150, box: [22, 10, 22], speed: [0.05, 0.12, 0.02], wander: 1.3, size: 0.06, color: 0xd6ff7a, shape: 'glow' }],
  };
};

/** Inside a sleeper carriage, mountains sliding past the window. */
export const train: BuildScene = (k, r, fresh) => {
  const W = 3.6, wood = { color: 0x8a4a26, vary: 0.08, gloss: 0.5 }, brass = { color: 0xe0ac4a, gloss: 1 };
  k.box(0, 0, -4.5, W, 0.05, 11, { color: 0x7a2438, vary: 0.04 }); k.box(0, 3.1, -4.5, W, 0.1, 11, { color: 0xf1e3c4 });
  k.box(-W / 2, 0, -4.5, 0.1, 3.1, 11, wood); // corridor side
  for (let i = 0; i < 5; i++) { k.box(-W / 2 + 0.07, 0.3, 0 - i * 2.2, 0.05, 2.5, 1.9, { color: 0x6d3519, vary: 0.05 }); k.box(-W / 2 + 0.09, 1.3, 0 - i * 2.2, 0.05, 1.1, 1.4, { color: 0xd8b98a, gloss: 0.4 }); }
  k.box(0, 0, -10, W, 3.1, 0.1, wood); k.box(0, 0.05, -9.92, 1, 2.3, 0.06, { color: 0x5f2c14 }); k.box(0, 1.3, -9.87, 0.7, 0.8, 0.04, { color: 0xffdf9e, emit: 0.7 }); k.ball(0.38, 1.1, -9.82, 0.07, brass, [1, 1, 1], 0, 5);
  const x = W / 2; // window wall
  k.box(x, 0, -4.5, 0.12, 0.95, 11, wood); k.box(x, 2.5, -4.5, 0.12, 0.6, 11, wood); k.box(x - 0.1, 0.92, -4.5, 0.32, 0.07, 11, brass);
  for (let i = 0; i < 6; i++) { const z = 1.1 - i * 2.2; k.box(x, 0.95, z, 0.14, 1.55, 0.3, wood); for (const s of [1, -1]) for (let q = 0; q < 4; q++) k.cyl(x - 0.12, 0.97, z + s * (0.2 + q * 0.07), 0.05, 0.05, 1.55, { color: q % 2 ? 0x1f7a6b : 0x2a9a86, sway: 0.03 }, 5); }
  k.box(x - 0.12, 2.5, -4.5, 0.08, 0.06, 11, brass);
  for (let i = 0; i < 4; i++) { // seats and tables
    const z = -1.6 - i * 2.2;
    for (const s of [1, -1]) { k.box(1.05, 0.05, z + s * 0.72, 1.25, 0.42, 0.5, { color: 0x1c5f6e }); k.box(1.05, 0.47, z + s * 0.9, 1.25, 0.95, 0.16, { color: 0x2a8495, vary: 0.05 }); for (let q = 0; q < 6; q++) k.ball(0.55 + (q % 3) * 0.5, 0.75 + Math.floor(q / 3) * 0.35, z + s * 0.81, 0.03, brass, [1, 1, 1], 0, 3); }
    k.box(1.35, 0.78, z, 0.75, 0.05, 0.55, { color: 0xb5703a, gloss: 0.8 }); k.cyl(1.35, 0.05, z, 0.05, 0.05, 0.75, brass, 6);
    k.cyl(1.5, 0.83, z, 0.09, 0.05, 0.05, brass, 7); k.cyl(1.5, 0.88, z, 0.02, 0.02, 0.22, brass, 4); k.cyl(1.5, 1.05, z, 0.16, 0.08, 0.16, { color: 0xffb84a, emit: 0.9 }, 10); k.cyl(1.18, 0.83, z + 0.06, 0.06, 0.05, 0.1, { color: 0xffffff, gloss: 1 }, 9); k.cyl(1.18, 0.925, z + 0.06, 0.05, 0.05, 0.01, { color: 0x7a3f1c }, 9);
  }
  for (const s of [1, -1]) k.box(s * 1.45, 2.45, -4.5, 0.5, 0.05, 11, brass); for (let i = 0; i < 6; i++) k.box(-1.4, 2.5, -0.8 - i * 1.6, 0.42, 0.4, r.range(0.6, 1), { color: r.pick([0x9c5a2a, 0x2c4a6a, 0xb8352f, 0xd9b27a]), vary: 0.05 });
  const glows: Glow[] = []; for (let i = 0; i < 4; i++) { const z = -1.6 - i * 2.2; k.ball(0, 2.95, z - 0.4, 0.2, { color: 0xffe2a0, emit: 1 }, [1, 0.5, 1], 0, 6); glows.push({ at: [1.5, 1.15, z], size: 0.6, color: 0xffa53a, power: 0.55 }, { at: [0, 2.85, z - 0.4], size: 0.9, color: 0xffcf8a, power: 0.3 }); }
  // Outside: three belts that slide past at different speeds, each made twice as long as it needs to be.
  const belt = (dist: number, len: number, speed: number, draw: (f: ReturnType<typeof fresh>) => void) => { const f = fresh(); draw(f); f.at(0, 0, len, 0, 1, () => draw(fresh2(f))); return { mesh: f.mesh(), pose: (t: number) => place(dist, 0, ((t * speed) % len) - len - 30) }; };
  const fresh2 = (f: ReturnType<typeof fresh>) => f, seedA = makeNoise(r);
  const wave = (z: number, len: number, a: number) => seedA(50 + Math.cos((z / len) * TAU) * a, 50 + Math.sin((z / len) * TAU) * a);
  const peaks = (f: ReturnType<typeof fresh>, len: number, h: number, a: number, c: number, snow: number, base: number) => { const N = 60; for (let i = 0; i < N; i++) { const z0 = (i / N) * len, z1 = ((i + 1) / N) * len, y0 = base + wave(z0, len, a) * h, y1 = base + wave(i + 1 === N ? 0 : z1, len, a) * h; f.quad([0, -14, z0], [0, y0 * 0.62, z0], [0, y1 * 0.62, z1], [0, -14, z1], { color: c, vary: 0.05 }); f.quad([0, y0 * 0.62, z0], [3, y0, z0], [3, y1, z1], [0, y1 * 0.62, z1], { color: snow, vary: 0.05 }); } };
  const spots = Array.from({ length: 46 }, () => [r.range(0, 14), r.float() * 96, r.range(0.8, 1.7)] as Vec3), poles = [0, 24, 48, 72];
  const movers = [
    belt(150, 360, 3.4, (f) => peaks(f, 360, 92, 5, 0x6d78b8, 0xf6e9ff, 0)), belt(80, 260, 8, (f) => peaks(f, 260, 26, 4, 0x3f7a72, 0x5fa37c, -4)),
    belt(9, 96, 15, (f) => { f.box(18, -3.2, 48, 50, 0.2, 96, { color: 0x7fb84c, vary: 0.05 }); for (const [x, z, s] of spots) f.at(x, -3.1, z, 0, s, () => { f.cyl(0, 0, 0, 0.2, 0.14, 1.4, { color: 0x5a3a28 }, 5); if (s > 1.2) for (let i = 0; i < 3; i++) f.cyl(0, 1 + i * 1.1, 0, 1.3 - i * 0.32, 0, 1.8, { color: 0x1f6a4a, top: 0x4fa35a }, 7); else f.ball(0, 2.3, 0, 1.3, { color: 0xe0782f, top: 0xffc04a, vary: 0.2 }, [1, 1, 1], 0.12, 5); }); }),
    belt(4.6, 96, 15, (f) => { for (const z of poles) { f.cyl(0, -3, z, 0.1, 0.08, 7.2, { color: 0x4a3426 }, 5); f.box(0, 3.6, z, 1.5, 0.12, 0.12, { color: 0x4a3426 }); } }),
  ];
  return {
    sky: { low: 0xffd9a0, mid: 0xf7a5a0, high: 0x6f86d6, clouds: 0.45, cloudColor: 0xffd9d0, sunSize: 1.2 }, sun: { dir: [0.9, 0.32, -0.45], color: 0xffc27a, power: 2.7 }, ambient: { up: 0xf0c9a0, down: 0xb5744a, power: 0.72 },
    fog: { color: 0xf3bfae, density: 0.0035, toSun: 0.6 }, camera: { eye: [-1.05, 1.62, 0.7], look: [1.5, 1.45, -1.75], fov: 66, sway: [0.05, 0.03, 0.05], period: 6 }, shadow: 12, movers, glows,
    particles: [{ count: 40, box: [4, 3, 8], speed: [0.02, 0.02, 0.01], wander: 0.2, size: 0.006, color: 0xffe9c0, shape: 'glow', center: [0, 1.6, -3] }],
  };
};

/** Rooftops at golden hour: washing lines, pigeons, kites, water tanks. */
export const rooftops: BuildScene = (k, r, fresh) => {
  const glows: Glow[] = [], walls = [0xf2d3a2, 0xe59a77, 0x9fc9c2, 0xf5e6cf, 0xd98a92, 0xf0b85a, 0xb8b3da];
  const roof = (x: number, z: number, w: number, d: number, top: number, c: number) => k.at(x, top, z, 0, 1, () => {
    k.box(0, -26, 0, w, 26, d, { color: c, vary: 0.03 }); k.box(0, 0, 0, w, 0.05, d, { color: mix(c, 0x8a6a5a, 0.35) }); for (const s of [1, -1]) { k.box(0, 0, s * (d / 2 - 0.12), w, 0.75, 0.24, { color: mix(c, 0xffffff, 0.2) }); k.box(s * (w / 2 - 0.12), 0, 0, 0.24, 0.75, d, { color: mix(c, 0xffffff, 0.2) }); }
    for (let i = 0; i < Math.floor(w / 2.2); i++) for (let j = 0; j < 4; j++) { const on = r.bool(0.3), q = -w / 2 + 1.1 + i * 2.2; k.box(q, -2.6 - j * 3, d / 2 + 0.02, 1.05, 1.6, 0.06, { color: on ? 0xffcf7a : 0x46586e, emit: on ? 0.6 : 0, gloss: 0.6 }); k.box(q, -2.75 - j * 3, d / 2 + 0.1, 1.3, 0.12, 0.3, { color: 0xffffff }); }
  });
  const tank = (x: number, y: number, z: number, c: number) => { for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) k.cyl(x + a, y, z + b, 0.06, 0.06, 1.2, { color: 0x5a4a48 }, 4); k.cyl(x, y + 1.2, z, 1, 1, 1.6, { color: c, gloss: 0.3 }, 14, true); k.cyl(x, y + 2.8, z, 1.05, 0.35, 0.4, { color: mix(c, 0, 0.2) }, 14); };
  const line = (a: Vec3, b: Vec3) => { const N = 12, at = (u: number): Vec3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 0.35, a[2] + (b[2] - a[2]) * u]; k.tube(Array.from({ length: N + 1 }, (_, i) => at(i / N)), () => 0.02, { color: 0x3b3340 }, 3); for (const p of [a, b]) k.cyl(p[0], p[1] - 2.2, p[2], 0.06, 0.05, 2.3, { color: 0x6b5248 }, 5); let u = 0.07; while (u < 0.9) { const w = r.range(0.07, 0.14), h = r.range(0.7, 1.5), p = at(u), q = at(u + w), c = r.pick([0xe8323f, 0xffffff, 0x1f9aa8, 0xffc02e, 0x7a3fa8, 0xff7fa8, 0x3f7fd0]); k.quad([p[0], p[1] - h, p[2]], [q[0], q[1] - h, q[2]], q, p, { color: c, vary: 0.05, sway: 0.0 }); const st = mix(c, 0xffffff, 0.5); k.quad([p[0], p[1] - h * 0.9, p[2] + 0.015], [q[0], q[1] - h * 0.9, q[2] + 0.015], [q[0], q[1] - h * 0.78, q[2] + 0.015], [p[0], p[1] - h * 0.78, p[2] + 0.015], { color: st }); u += w + 0.02; } };
  roof(0, -4.5, 13, 13, 0, 0xe9c79a); line([-5.6, 2.5, -6.2], [2.6, 2.5, -8.4]); line([5.8, 2.6, -3.6], [2.6, 2.5, -8.4]);
  tank(-4.8, 0.05, -9.3, 0x2b3646); k.box(4.4, 0, -9, 2.6, 2.4, 2.4, { color: 0xf3e2c6 }); k.box(4.1, 0, -7.77, 0.95, 1.9, 0.06, { color: 0x1f7a8a }); 
  for (let i = 0; i < 9; i++) { const x = r.range(-5.5, 5.5), z = r.bool() ? -10 : r.range(-9, -3), c = r.pick([0xb5532e, 0xd17a44]); if (Math.abs(x) < 2.2 && z > -9) continue; k.cyl(x, 0.05, z, 0.22, 0.32, 0.45, { color: c }, 9); k.ball(x, 0.85, z, 0.42, { color: 0x2f8a45, top: 0x8fd04a, vary: 0.3 }, [1, 1, 1], 0.2, 5); if (r.bool()) for (let q = 0; q < 6; q++) k.ball(x + r.range(-0.4, 0.4), 0.9 + r.range(-0.2, 0.4), z + r.range(-0.4, 0.4), 0.1, { color: r.pick([0xff3f6a, 0xffd02e, 0xffffff]) }, [1, 1, 1], 0, 4); }
  for (let gx = -5; gx <= 5; gx++) for (let gz = 0; gz < 8; gz++) { const x = gx * 11 + r.range(-1.4, 1.4), z = -18 - gz * 10.5 + r.range(-1, 1), top = r.range(-5, 1.4) - (Math.abs(gx) < 2 ? 2 : 0) + gz * 0.15; roof(x, z, r.range(7, 10), r.range(7, 9.4), top, r.pick(walls)); if (r.bool(0.5)) tank(x + r.range(-2, 2), top, z + r.range(-2, 2), r.pick([0x2b3646, 0xe8e4da, 0x2f6fae])); if (r.bool(0.4)) line([x - 3, top + 2.3, z], [x + 3, top + 2.3, z + 1]); if (r.bool(0.35)) { k.cyl(x + 2, top, z - 2, 0.04, 0.03, 3.5, { color: 0x3b3340 }, 4); for (let i = 0; i < 4; i++) k.box(x + 2, top + 2.2 + i * 0.35, z - 2, 1.3 - i * 0.2, 0.03, 0.03, { color: 0x3b3340 }); } }
  k.at(15, -4, -58, 0, 1, () => { k.box(0, -20, 0, 9, 28, 9, { color: 0xf6e8cc }); k.cyl(0, 8, 0, 4.4, 4.4, 2.2, { color: 0xf6e8cc }, 20, true); for (let i = 0; i < 7; i++) { const q = (i / 7) * 1.5, q1 = ((i + 1) / 7) * 1.5; k.cyl(0, 10.2 + Math.sin(q) * 5.6, 0, Math.cos(q) * 4.8, Math.cos(q1) * 4.8, (Math.sin(q1) - Math.sin(q)) * 5.6, { color: 0x3fa79a, gloss: 0.6 }, 20, true); } k.cyl(0, 15.6, 0, 0.3, 0, 3, { color: 0xffc83a, gloss: 1 }, 6); for (const s of [1, -1]) { k.cyl(s * 7, -20, 2, 1, 0.8, 34, { color: 0xf3dcb4 }, 10, true); k.cyl(s * 7, 14, 2, 1.2, 0, 3, { color: 0x3fa79a }, 10, true); } });
  const movers = [];
  for (let i = 0; i < 5; i++) { const f = fresh(), a = r.pick([0xff3b4e, 0x2fb7ff, 0xffd02e, 0x3fcf6a, 0xff7ad0]), b = r.pick([0xffffff, 0x2b2f6a, 0xff8a2a]); f.tri([0, 1, 0], [-0.8, 0, 0], [0, 0, 0.12], { color: a, emit: 0.25 }); f.tri([0, 1, 0], [0, 0, 0.12], [0.8, 0, 0], { color: b, emit: 0.25 }); f.tri([0, -0.9, 0], [0, 0, 0.12], [-0.8, 0, 0], { color: b, emit: 0.25 }); f.tri([0, -0.9, 0], [0.8, 0, 0], [0, 0, 0.12], { color: a, emit: 0.25 }); for (let j = 0; j < 5; j++) f.tri([0, -1 - j * 0.35, 0], [-0.13, -1.25 - j * 0.35, 0], [0.13, -1.25 - j * 0.35, 0], { color: a }); f.tube([[0, 0, 0.1], [-2, -7, 3], [-7, -16, 7]], () => 0.012, { color: 0xffffff }, 3); const x = -9 + i * 4.6, y = 7 + (i % 3) * 2.2, z = -15 - (i % 2) * 7; movers.push({ mesh: f.mesh(), pose: (t: number) => place(x + Math.sin(t * 0.5 + i * 2) * 1.6, y + Math.sin(t * 0.8 + i) * 0.7, z, Math.sin(t * 0.6 + i) * 0.4, 0, Math.sin(t * 0.9 + i) * 0.35, 1) }); }
  const f = fresh(); for (let i = 0; i < 22; i++) { const x = r.normal() * 2.2, y = r.normal() * 0.7, z = r.normal() * 1.4, u = r.range(-0.2, 0.35); f.ball(x, y, z, 0.13, { color: 0x4a4f66 }, [2, 0.8, 0.8], 0, 3); f.tri([x + 0.12, y, z], [x - 0.12, y + u, z + 0.5], [x - 0.15, y, z], { color: 0xc9ccdc }); f.tri([x + 0.12, y, z], [x - 0.12, y + u, z - 0.5], [x - 0.15, y, z], { color: 0xc9ccdc }); } movers.push({ mesh: f.mesh(), pose: (t: number) => place(Math.cos(t * 0.3) * 15, 5.5 + Math.sin(t * 0.6), -27 + Math.sin(t * 0.3) * 9, -t * 0.3 - Math.PI / 2, 0.25) });
  return {
    sky: { low: 0xffe0a0, mid: 0xffae7a, high: 0x6fa0d8, clouds: 0.42, cloudColor: 0xffd2b0, sunSize: 1.7 }, sun: { dir: [-0.6, 0.27, -0.75], color: 0xffbd6a, power: 2.8 }, ambient: { up: 0xc4b3e0, down: 0xc58058, power: 0.85 },
    fog: { color: 0xffc692, density: 0.0085, toSun: 0.9 }, camera: { eye: [0.3, 2.1, 1.2], look: [0.2, 2.2, -16], fov: 60, sway: [0.6, 0.12, 0.3] }, shadow: 26, movers, glows,
  };
};
