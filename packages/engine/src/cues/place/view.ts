import { Rng } from '../../core/rng.ts';
import type { PlaceFamily } from '../../design/protocol.ts';
import { Kit, type Mesh } from './kit.ts';
import { identity, lookAt, mul, ortho, perspective, sub, unit, type Mat4, type Vec3 } from './math.ts';
import type { Scene } from './scene.ts';
import { SCENES } from './scenes/index.ts';
import * as S from './shaders.ts';

interface Program { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }
interface Loaded {
  scene: Scene;
  main: GpuMesh;
  movers: { mesh: GpuMesh; pose: (t: number) => Mat4 }[];
  glow: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number } | null;
  shadow: WebGLTexture | null;
  shadowVP: Mat4;
}
interface GpuMesh { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; vertices: number }

const SHADOW = 2048;
const lin = (hex: number, k = 1): [number, number, number] => [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2 * k) as [number, number, number];

/** Builds the geometry of a place. Pure: runs in Node too, which is how the tests check every scene. */
export function buildPlace(family: PlaceFamily, seed: string): { scene: Scene; mesh: Mesh } {
  const rng = new Rng(seed, 'place', family);
  const kit = new Kit(new Rng(seed, 'place', family, 'shade'));
  let extra = 0;
  const scene = SCENES[family](kit, rng, () => new Kit(new Rng(seed, 'place', family, 'mover', extra++)));
  return { scene, mesh: kit.mesh() };
}

/** Draws places into one canvas. Prepare several, then switch between them at no cost. */
export class PlaceView {
  readonly canvas: HTMLCanvasElement;
  #gl: WebGL2RenderingContext;
  #p: Record<'mesh' | 'depth' | 'sky' | 'water' | 'glow' | 'dust', Program>;
  #empty: WebGLVertexArrayObject;
  #ready = new Map<string, Loaded>();
  #now: Loaded | null = null;
  #cut: [number, number] | null = null;
  #mirror: { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer; w: number; h: number } | null = null;
  /** Pixels drawn per CSS pixel. Lowered by the caller when frames run late. */
  sharpness = 1;
  /** Leaves out the last steps of the drawing: 0 nothing, 1 no air or water, 2 no sun either, 3 no paint either. */
  bare: 0 | 1 | 2 | 3 = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('This browser cannot draw 3D (WebGL 2 is off)');
    this.#gl = gl;
    this.#p = {
      mesh: this.#program(S.MESH_VS, S.MESH_FS), depth: this.#program(S.MESH_VS, S.DEPTH_FS), sky: this.#program(S.SKY_VS, S.SKY_FS),
      water: this.#program(S.WATER_VS, S.WATER_FS), glow: this.#program(S.GLOW_VS, S.GLOW_FS), dust: this.#program(S.DUST_VS, S.DUST_FS),
    };
    this.#empty = gl.createVertexArray()!;
  }

  prepare(family: PlaceFamily, seed: string): void {
    const key = `${family} ${seed}`;
    if (this.#ready.has(key)) return;
    const { scene, mesh } = buildPlace(family, seed);
    const main = this.#upload(mesh);
    const movers = (scene.movers ?? []).map((m) => ({ mesh: this.#upload(m.mesh), pose: m.pose }));
    const item: Loaded = { scene, main, movers, glow: this.#glows(scene), shadow: null, shadowVP: identity() };
    if (scene.shadow) this.#bakeShadow(item, scene.shadow);
    this.#ready.set(key, item);
  }

  show(family: PlaceFamily, seed: string): void {
    this.prepare(family, seed);
    this.#now = this.#ready.get(`${family} ${seed}`)!;
  }

  /** Draws the place twice, split by an upright line at `share` of the width, with different steps left out on each side. */
  wipe(t: number, look: { x: number; y: number }, calm: boolean, left: PlaceView['bare'], right: PlaceView['bare'], share: number): void {
    const w = this.canvas.width, x = Math.round(w * Math.max(0, Math.min(1, share))), before = this.bare;
    if (x < w) { this.bare = right; this.#cut = [x, w - x]; this.render(t, look, calm); }
    if (x > 0) { this.bare = left; this.#cut = [0, x]; this.render(t, look, calm); }
    this.#cut = null; this.bare = before; this.#gl.disable(this.#gl.SCISSOR_TEST);
  }

  /** How many triangles the current place is made of. */
  get triangles(): number { const it = this.#now; return it ? (it.main.vertices + it.movers.reduce((n, m) => n + m.mesh.vertices, 0)) / 3 : 0; }

  /** Frees everything except the places named. */
  keepOnly(keys: readonly string[]): void {
    const gl = this.#gl;
    for (const [k, v] of this.#ready) {
      if (keys.includes(k) || v === this.#now) continue;
      for (const m of [v.main, ...v.movers.map((x) => x.mesh)]) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buffer); }
      if (v.glow) { gl.deleteVertexArray(v.glow.vao); gl.deleteBuffer(v.glow.buffer); }
      if (v.shadow) gl.deleteTexture(v.shadow);
      this.#ready.delete(k);
    }
  }

  resize(): void {
    const w = Math.max(2, Math.round(this.canvas.clientWidth * this.sharpness)), h = Math.max(2, Math.round(this.canvas.clientHeight * this.sharpness));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  /** Draws the current place at `t` seconds, with the head turned by `look` (-1 to 1 each way). */
  render(t: number, look: { x: number; y: number } = { x: 0, y: 0 }, calm = false): void {
    const it = this.#now;
    if (!it) return;
    const gl = this.#gl, { scene } = it, { camera } = scene;
    const w = this.canvas.width, h = this.canvas.height, aspect = w / h;
    const s = calm ? [0, 0, 0] : camera.sway ?? [0.6, 0.15, 0.3], P = (2 * Math.PI * t) / (camera.period ?? 26);
    const eye: Vec3 = [camera.eye[0] + Math.sin(P) * s[0], camera.eye[1] + Math.sin(P * 1.7 + 1) * s[1], camera.eye[2] + Math.cos(P * 0.8) * s[2]];
    let dir = unit(sub(camera.look, camera.eye));
    const yaw = Math.atan2(dir[0], dir[2]) - look.x * 0.55, pitch = Math.max(-1.3, Math.min(1.3, Math.asin(dir[1]) + look.y * 0.3));
    dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const at: Vec3 = [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]];
    // A tall phone screen gets a wider lens, so the subject still fits across.
    const fov = ((camera.fov ?? 50) * Math.PI) / 180, fovY = aspect >= 1.2 ? fov : 2 * Math.atan(Math.tan(fov / 2) * Math.min(1.75, 1.2 / aspect));
    const proj = perspective(fovY, aspect, 0.1, 900), view = lookAt(eye, at), vp = mul(proj, view);
    gl.disable(gl.SCISSOR_TEST);
    const right: Vec3 = [view[0], view[4], view[8]], up: Vec3 = [view[1], view[5], view[9]];

    if (scene.water && !this.bare) {
      const m = this.#mirrorTarget(Math.max(2, w >> 1), Math.max(2, h >> 1)), y = scene.water.y;
      const flipped = mul(vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1]));
      const eye2: Vec3 = [eye[0], 2 * y - eye[1], eye[2]];
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
      gl.viewport(0, 0, m.w, m.h);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      this.#world(it, flipped, eye2, t, y - 0.02, true, calm);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, w, h);
    if (this.#cut) { gl.enable(gl.SCISSOR_TEST); gl.scissor(this.#cut[0], 0, this.#cut[1], h); }
    gl.clearColor(1, 0.957, 0.863, 1);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    this.#world(it, vp, eye, t, -1e6, false, calm);
    if (this.bare) { gl.bindVertexArray(null); return; }

    gl.enable(gl.BLEND);
    if (scene.water) {
      const p = this.#p.water, W = scene.water;
      this.#shared(p, scene, eye, t);
      gl.uniformMatrix4fv(p.at('uVP'), false, vp);
      gl.uniform4f(p.at('uPlane'), W.size ?? 400, W.y, W.cz ?? 0, 0);
      gl.uniform3fv(p.at('uWater'), lin(W.color));
      gl.uniform2f(p.at('uWaterK'), W.clear, W.ripple);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.#mirror!.tex); gl.uniform1i(p.at('uMirror'), 1);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.#empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.depthMask(false);
    for (const d of scene.particles ?? []) {
      const p = this.#p.dust;
      this.#shared(p, scene, eye, t);
      gl.uniformMatrix4fv(p.at('uVP'), false, vp);
      gl.uniform3fv(p.at('uRight'), right); gl.uniform3fv(p.at('uUp'), up);
      gl.uniform3fv(p.at('uBox'), d.box); gl.uniform3fv(p.at('uSpeed'), d.speed); gl.uniform3fv(p.at('uCenter'), d.center ?? eye);
      gl.uniform4f(p.at('uDust'), d.wander, d.size, { dot: 0, streak: 1, petal: 2, glow: 3 }[d.shape], 0);
      gl.uniform4f(p.at('uDustCol'), ...lin(d.color), d.shape === 'streak' ? 0.4 : 0.9);
      gl.blendFunc(gl.SRC_ALPHA, d.shape === 'glow' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.#empty);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, calm ? d.count >> 1 : d.count);
    }
    if (it.glow) {
      const p = this.#p.glow;
      this.#shared(p, scene, eye, t);
      gl.uniformMatrix4fv(p.at('uVP'), false, vp);
      gl.uniform3fv(p.at('uRight'), right); gl.uniform3fv(p.at('uUp'), up);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(it.glow.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, it.glow.count);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  #world(it: Loaded, vp: Mat4, eye: Vec3, t: number, clip: number, mirrored: boolean, calm: boolean): void {
    const gl = this.#gl, { scene } = it, p = this.#p.mesh;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    this.#shared(p, scene, eye, t);
    gl.uniformMatrix4fv(p.at('uVP'), false, vp);
    gl.uniformMatrix4fv(p.at('uShadowVP'), false, it.shadowVP);
    gl.uniform1f(p.at('uWind'), calm ? 0 : 1);
    gl.uniform1f(p.at('uClip'), clip);
    gl.uniform1f(p.at('uBare'), this.bare);
    gl.uniform1f(p.at('uLinear'), mirrored ? 1 : 0);
    gl.uniform1f(p.at('uCaustic'), scene.sky.mode === 'water' ? 1.1 : 0);
    gl.uniform3fv(p.at('uAmbUp'), lin(scene.ambient.up, scene.ambient.power));
    gl.uniform3fv(p.at('uAmbDown'), lin(scene.ambient.down, scene.ambient.power));
    gl.uniform1f(p.at('uHasShadow'), it.shadow ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.shadow ?? this.#blank()); gl.uniform1i(p.at('uShadow'), 0);
    gl.uniformMatrix4fv(p.at('uModel'), false, identity());
    gl.bindVertexArray(it.main.vao);
    gl.drawArrays(gl.TRIANGLES, 0, it.main.vertices);
    for (const m of it.movers) {
      gl.uniformMatrix4fv(p.at('uModel'), false, m.pose(calm ? 3 : t));
      gl.bindVertexArray(m.mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.mesh.vertices);
    }
    if (this.bare) return;
    const s = this.#p.sky;
    this.#shared(s, scene, eye, t);
    gl.uniform1f(s.at('uLinear'), mirrored ? 1 : 0);
    gl.uniformMatrix4fv(s.at('uInvVP'), false, invert(vp));
    gl.bindVertexArray(this.#empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  #shared(p: Program, s: Scene, eye: Vec3, t: number): void {
    const gl = this.#gl;
    gl.useProgram(p.id);
    gl.uniform3fv(p.at('uEye'), eye);
    gl.uniform1f(p.at('uTime'), t);
    gl.uniform3fv(p.at('uSunDir'), unit(s.sun.dir));
    gl.uniform3fv(p.at('uSunCol'), lin(s.sun.color, s.sun.power));
    gl.uniform3fv(p.at('uLow'), lin(s.sky.low)); gl.uniform3fv(p.at('uMid'), lin(s.sky.mid)); gl.uniform3fv(p.at('uHigh'), lin(s.sky.high));
    gl.uniform4f(p.at('uSkyA'), s.sky.sunSize ?? 0, s.sky.stars ?? 0, s.sky.clouds ?? 0, s.sky.aurora ?? 0);
    gl.uniform4f(p.at('uSkyB'), { air: 0, water: 1, space: 2, none: 3 }[s.sky.mode ?? 'air'], 0, 0, 0);
    gl.uniform3fv(p.at('uCloudCol'), lin(s.sky.cloudColor ?? 0xffffff));
    gl.uniform3fv(p.at('uFog'), lin(s.fog.color));
    gl.uniform2f(p.at('uFogK'), s.fog.density, s.fog.toSun ?? 0.6);
    gl.uniform1f(p.at('uExposure'), s.exposure ?? 1);
  }

  #bakeShadow(it: Loaded, half: number): void {
    const gl = this.#gl;
    const d = unit(it.scene.sun.dir), look = it.scene.camera.look, eye = it.scene.camera.eye;
    const c: Vec3 = [(look[0] + eye[0]) / 2, 0, (look[2] + eye[2]) / 2 + (look[2] - eye[2]) * 0.1];
    const far = half * 4;
    const from: Vec3 = [c[0] + d[0] * far / 2, c[1] + d[1] * far / 2, c[2] + d[2] * far / 2];
    it.shadowVP = mul(ortho(half, half, 1, far), lookAt(from, c, Math.abs(d[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]));
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW, SHADOW, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    const p = this.#p.depth;
    gl.useProgram(p.id);
    gl.uniformMatrix4fv(p.at('uVP'), false, it.shadowVP);
    gl.uniformMatrix4fv(p.at('uModel'), false, identity());
    gl.uniform1f(p.at('uWind'), 0);
    gl.bindVertexArray(it.main.vao);
    gl.drawArrays(gl.TRIANGLES, 0, it.main.vertices);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    it.shadow = tex;
  }

  #blankTex: WebGLTexture | null = null;
  #blank(): WebGLTexture {
    if (this.#blankTex) return this.#blankTex;
    const gl = this.#gl, tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    return (this.#blankTex = tex);
  }

  #mirrorTarget(w: number, h: number) {
    const gl = this.#gl;
    if (this.#mirror?.w === w && this.#mirror.h === h) return this.#mirror;
    const m = this.#mirror ?? { fbo: gl.createFramebuffer()!, tex: gl.createTexture()!, depth: gl.createRenderbuffer()!, w, h };
    m.w = w; m.h = h;
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, m.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, m.depth);
    return (this.#mirror = m);
  }

  #upload(mesh: Mesh): GpuMesh {
    const gl = this.#gl, vao = gl.createVertexArray()!, buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, 24, 20);
    gl.bindVertexArray(null);
    return { vao, buffer, vertices: mesh.vertices };
  }

  #glows(scene: Scene): Loaded['glow'] {
    const list = scene.glows ?? [];
    if (!list.length) return null;
    const gl = this.#gl, data = new Float32Array(list.length * 9);
    list.forEach((g, i) => data.set([...g.at, g.size, ((g.color >> 16) & 255) / 255, ((g.color >> 8) & 255) / 255, (g.color & 255) / 255, g.power ?? 0.6, g.flicker ?? 0], i * 9));
    const vao = gl.createVertexArray()!, buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([loc, n, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 36, off); gl.vertexAttribDivisor(loc, 1); });
    gl.bindVertexArray(null);
    return { vao, buffer, count: list.length };
  }

  #program(vs: string, fs: string): Program {
    const gl = this.#gl, id = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader failed');
      gl.attachShader(id, sh);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? 'link failed');
    const seen = new Map<string, WebGLUniformLocation | null>();
    return { id, at: (n) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(id, n)); return seen.get(n)!; } };
  }
}

function invert(m: Mat4): Mat4 {
  const o = new Float32Array(16);
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o.set([
    (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
    (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
    (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
    (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d,
  ]);
  return o;
}

