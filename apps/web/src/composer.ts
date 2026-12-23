import { renderTune } from '@engine/cues/tune/tune.ts';
import type { TuneFamily } from '@engine/design/protocol.ts';
self.onmessage = (e: MessageEvent<{ id: number; family: TuneFamily; seed: string }>) => {
  const tune = renderTune(e.data.family, e.data.seed);
  (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ id: e.data.id, tune }, [tune.left.buffer, tune.right.buffer]);
};
