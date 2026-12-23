import type { Rng } from '../../core/rng.ts';
import { cross, identity, mul, place, sub, unit, type Mat4, type Vec3 } from './math.ts';

export interface Paint {
  /** 0xrrggbb. */
  color: number;
  /** Random brightness change per face, 0 to 1. */
  vary?: number;
  /** Lights itself, 0 to 1. */
  emit?: number;
  /** How far the top of a shape moves in the wind, 0 to 1. */
  sway?: number;
  gloss?: number;
  /** Colour towards the top of the shape. */
  top?: number;
}

export interface Mesh { data: ArrayBuffer; vertices: number }

const STRIDE = 24;

/** Builds one big mesh out of simple shapes. Every face is flat-shaded unless a shape asks to be smooth. */
export class Kit {
  #buf = new ArrayBuffer(STRIDE * 3 * 8192);
  #view = new DataView(this.#buf);
  #n = 0;
  #m: Mat4 = identity();
  readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  mesh(): Mesh {
    return { data: this.#buf.slice(0, this.#n * STRIDE), vertices: this.#n };
  }

  /** Draws inside a moved, turned and scaled frame. */
  at(x: number, y: number, z: number, ry: number, scale: number, draw: () => void, rx = 0, rz = 0): void {
    const keep = this.#m;
    this.#m = mul(keep, place(x, y, z, ry, rx, rz, scale));
    draw();
    this.#m = keep;
  }

  #world(p: Vec3): Vec3 {
    const m = this.#m;
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  }

  #vertex(p: Vec3, n: Vec3, c: number, light: number, emit: number, sway: number, gloss: number): void {
    if ((this.#n + 1) * STRIDE > this.#buf.byteLength) {
      const bigger = new ArrayBuffer(this.#buf.byteLength * 2);
      new Uint8Array(bigger).set(new Uint8Array(this.#buf));
      this.#buf = bigger;
      this.#view = new DataView(bigger);
    }
    const o = this.#n++ * STRIDE, v = this.#view;
    v.setFloat32(o, p[0], true); v.setFloat32(o + 4, p[1], true); v.setFloat32(o + 8, p[2], true);
    v.setInt8(o + 12, Math.round(n[0] * 127)); v.setInt8(o + 13, Math.round(n[1] * 127)); v.setInt8(o + 14, Math.round(n[2] * 127));
    const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * light)));
    v.setUint8(o + 16, ch(16)); v.setUint8(o + 17, ch(8)); v.setUint8(o + 18, ch(0)); v.setUint8(o + 19, Math.round(emit * 255));
    v.setUint8(o + 20, Math.round(sway * 255)); v.setUint8(o + 21, Math.round(gloss * 255));
  }

  /** One triangle in local space. `h` gives each corner's height in the shape, 0 to 1, for sway and top colour. */
  tri(a: Vec3, b: Vec3, c: Vec3, paint: Paint, h: Vec3 = [0, 0, 0], normals?: [Vec3, Vec3, Vec3], shade = 1): void {
    const A = this.#world(a), B = this.#world(b), C = this.#world(c);
    const flat = unit(cross(sub(B, A), sub(C, A)));
    const light = shade * (1 + (paint.vary ?? 0) * (this.rng.float() - 0.5));
    const put = (p: Vec3, i: 0 | 1 | 2) => {
      let n = flat;
      if (normals) {
        const m = this.#m, q = normals[i];
        n = unit([m[0] * q[0] + m[4] * q[1] + m[8] * q[2], m[1] * q[0] + m[5] * q[1] + m[9] * q[2], m[2] * q[0] + m[6] * q[1] + m[10] * q[2]]);
      }
      const col = paint.top === undefined ? paint.color : mix(paint.color, paint.top, h[i]);
      this.#vertex(p, n, col, light, paint.emit ?? 0, (paint.sway ?? 0) * h[i], paint.gloss ?? 0);
    };
    put(A, 0); put(B, 1); put(C, 2);
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, paint: Paint, h: [number, number, number, number] = [0, 0, 1, 1]): void {
    this.tri(a, b, c, paint, [h[0], h[1], h[2]]);
    this.tri(a, c, d, paint, [h[0], h[2], h[3]]);
  }

  /** A box standing on (x, y, z). `taper` narrows the top. */
  box(x: number, y: number, z: number, w: number, hgt: number, d: number, paint: Paint, ry = 0, taper = 1): void {
    this.at(x, y, z, ry, 1, () => {
      const X = w / 2, Z = d / 2, x2 = X * taper, z2 = Z * taper;
      const p: Vec3[] = [[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z], [-x2, hgt, -z2], [x2, hgt, -z2], [x2, hgt, z2], [-x2, hgt, z2]];
      this.quad(p[3], p[2], p[6], p[7], paint); this.quad(p[1], p[0], p[4], p[5], paint);
      this.quad(p[2], p[1], p[5], p[6], paint); this.quad(p[0], p[3], p[7], p[4], paint);
      this.quad(p[7], p[6], p[5], p[4], paint, [1, 1, 1, 1]);
      this.quad(p[0], p[1], p[2], p[3], paint, [0, 0, 0, 0]);
    });
  }

  /** A round column, cone or disc. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, hgt: number, paint: Paint, seg = 8, softly = false): void {
    const slope = (r0 - r1) / Math.max(hgt, 1e-3);
    const ring = (r: number, h: number, i: number): Vec3 => { const a = (i / seg) * Math.PI * 2; return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; };
    const nor = (i: number): Vec3 => { const a = (i / seg) * Math.PI * 2; return unit([Math.cos(a), slope, Math.sin(a)]); };
    for (let i = 0; i < seg; i++) {
      const a = ring(r0, 0, i), b = ring(r0, 0, i + 1), c = ring(r1, hgt, i + 1), d = ring(r1, hgt, i);
      const n = softly ? [nor(i), nor(i + 1)] : null;
      if (r1 > 0) this.tri(a, d, c, paint, [0, 1, 1], n ? [n[0], n[0], n[1]] : undefined);
      this.tri(a, c, b, paint, [0, 1, 0], n ? [n[0], n[1], n[1]] : undefined);
      if (r1 > 0) this.tri([x, y + hgt, z], c, d, paint, [1, 1, 1]);
      if (r0 > 0) this.tri([x, y, z], a, b, paint, [0, 0, 0]);
    }
  }

  /** A ball, squashed by `s` and roughened by `bump`. */
  ball(x: number, y: number, z: number, r: number, paint: Paint, s: Vec3 = [1, 1, 1], bump = 0, rows = 6, softly = false): void {
    const cols = rows + 2;
    const at: Vec3[][] = [], nor: Vec3[][] = [];
    for (let i = 0; i <= rows; i++) {
      at[i] = []; nor[i] = [];
      const phi = (i / rows) * Math.PI;
      for (let j = 0; j < cols; j++) {
        const th = ((j + (i % 2) * 0.5) / cols) * Math.PI * 2;
        const n: Vec3 = [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
        const k = r * (1 + (i > 0 && i < rows ? bump * (this.rng.float() - 0.5) * 2 : 0));
        at[i][j] = [x + n[0] * k * s[0], y + n[1] * k * s[1], z + n[2] * k * s[2]];
        nor[i][j] = unit([n[0] / s[0], n[1] / s[1], n[2] / s[2]]);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const j1 = (j + 1) % cols, odd = i % 2;
      const h0 = 1 - i / rows, h1 = 1 - (i + 1) / rows;
      const T = (a: [number, number], b: [number, number], c: [number, number]) => {
        const hh = (q: [number, number]) => (q[0] === i ? h0 : h1);
        this.tri(at[a[0]][a[1]], at[b[0]][b[1]], at[c[0]][c[1]], paint, [hh(a), hh(b), hh(c)],
          softly ? [nor[a[0]][a[1]], nor[b[0]][b[1]], nor[c[0]][c[1]]] : undefined);
      };
      if (odd) {
        if (i < rows - 1) T([i, j], [i + 1, j1], [i + 1, j]);
        if (i > 0) T([i, j], [i, j1], [i + 1, j1]); else if (i < rows - 1) T([i, j], [i, j1], [i + 1, j1]);
        if (i === rows - 1) T([i, j], [i, j1], [i + 1, j]);
      } else {
        if (i < rows - 1) T([i, j], [i + 1, j], [i + 1, (j + cols - 1) % cols]);
        if (i > 0) T([i, j], [i, j1], [i + 1, j]);
      }
    }
  }

  /** A square of land. */
  land(size: number, cells: number, height: (x: number, z: number) => number, color: (x: number, z: number, y: number, steep: number) => number, opt: { gloss?: number; vary?: number; softly?: boolean; cx?: number; cz?: number } = {}): void {
    const { gloss = 0, vary = 0.06, softly = false, cx = 0, cz = 0 } = opt;
    const step = size / cells, h: Float64Array[] = [];
    const X = (i: number) => cx + (i - cells / 2) * step, Z = (j: number) => cz + (j - cells / 2) * step;
    for (let i = 0; i <= cells; i++) { h[i] = new Float64Array(cells + 1); for (let j = 0; j <= cells; j++) h[i][j] = height(X(i), Z(j)); }
    const N = (i: number, j: number): Vec3 => {
      const l = h[Math.max(0, i - 1)][j], r = h[Math.min(cells, i + 1)][j], d = h[i][Math.max(0, j - 1)], u = h[i][Math.min(cells, j + 1)];
      return unit([(l - r) / (2 * step), 1, (d - u) / (2 * step)]);
    };
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const P = (a: number, b: number): Vec3 => [X(i + a), h[i + a][j + b], Z(j + b)];
      const flip = (i + j) % 2 === 0;
      const tris: [number, number][][] = flip ? [[[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 1], [1, 0]]] : [[[0, 0], [0, 1], [1, 0]], [[1, 0], [0, 1], [1, 1]]];
      for (const t of tris) {
        const [a, b, c] = t.map(([p, q]) => P(p, q)) as [Vec3, Vec3, Vec3];
        const n = unit(cross(sub(b, a), sub(c, a)));
        const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
        this.tri(a, b, c, { color: color(mx, mz, my, 1 - n[1]), gloss, vary }, [0, 0, 0],
          softly ? (t.map(([p, q]) => N(i + p, j + q)) as [Vec3, Vec3, Vec3]) : undefined);
      }
    }
  }

  /** A tube through points, with a radius along its length. */
  tube(points: readonly Vec3[], radius: (t: number) => number, paint: Paint, seg = 6): void {
    const rings: Vec3[][] = [];
    const last = points.length - 1;
    points.forEach((p, i) => {
      const dir = unit(sub(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]));
      const side = unit(cross(dir, Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, dir), r = radius(i / last);
      rings.push(Array.from({ length: seg }, (_, j) => {
        const a = (j / seg) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
        return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s] as Vec3;
      }));
    });
    for (let i = 0; i < last; i++) for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg, h0 = i / last, h1 = (i + 1) / last;
      this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k], paint, [h0, h1, h1, h0]);
    }
  }
}

export function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
}
