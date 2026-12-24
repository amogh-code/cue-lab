import type { PlaceFamily } from '@engine/design/protocol.ts';
import { reel } from './toy.ts';

/** Puts a cardboard reel into every paper sleeve on the page. */
export const dress = (): void => document.querySelectorAll<HTMLElement>('[data-reel]').forEach((el) => el.append(reel(el.dataset.reel!.split(' ') as PlaceFamily[]).el));
