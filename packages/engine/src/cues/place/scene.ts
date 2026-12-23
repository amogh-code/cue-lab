import type { Rng } from '../../core/rng.ts';
import type { Kit, Mesh } from './kit.ts';
import type { Mat4, Vec3 } from './math.ts';

export interface Glow { at: Vec3; size: number; color: number; /** 0 to 1 */ power?: number; flicker?: number }

export interface Scene {
  /** Sky from the horizon up. */
  sky: { low: number; mid: number; high: number; sun?: number; sunSize?: number; stars?: number; clouds?: number; cloudColor?: number; aurora?: number; mode?: 'air' | 'water' | 'space' | 'none' };
  /** Direction towards the light. */
  sun: { dir: Vec3; color: number; power: number };
  ambient: { up: number; down: number; power: number };
  fog: { color: number; density: number; toSun?: number };
  camera: { eye: Vec3; look: Vec3; fov?: number; /** metres of slow drift */ sway?: Vec3; period?: number; /** forward speed, wrapped by the scene */ };
  water?: { y: number; color: number; clear: number; ripple: number; size?: number; cz?: number };
  particles?: { count: number; box: Vec3; speed: Vec3; wander: number; size: number; color: number; shape: 'dot' | 'streak' | 'petal' | 'glow'; center?: Vec3 }[];
  glows?: Glow[];
  movers?: { mesh: Mesh; pose: (t: number) => Mat4; shadow?: boolean }[];
  /** Half-width of the area that casts shadows. 0 for none. */
  shadow?: number;
  exposure?: number;
}

export type BuildScene = (kit: Kit, rng: Rng, fresh: () => Kit) => Scene;
