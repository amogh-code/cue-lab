import type { PlaceFamily } from '../../../design/protocol.ts';
import type { BuildScene } from '../scene.ts';
import { city, ghats, harbour, library } from './built.ts';
import { fungi, mars, orbit, orchard, rooftops, train } from './far.ts';
import { aurora, cavern, dunes, pines, reef, terraces } from './wild.ts';

export const SCENES: Record<PlaceFamily, BuildScene> = { reef, dunes, pines, city, library, terraces, mars, harbour, ghats, cavern, orchard, orbit, fungi, train, rooftops, aurora };
