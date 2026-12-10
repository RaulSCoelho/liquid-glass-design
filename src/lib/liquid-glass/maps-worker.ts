// Maps Worker entry: generates optical maps off the main thread on an OffscreenCanvas.
import { createMaps, type MapArgs } from "./maps";

let canvas: OffscreenCanvas | undefined;
self.onmessage = async ({ data }: MessageEvent<MapArgs>) => {
  if (typeof OffscreenCanvas !== "function" || !OffscreenCanvas.prototype.convertToBlob) {
    self.postMessage({ unavailable: true });
    return;
  }
  try {
    canvas ??= new OffscreenCanvas(1, 1);
    self.postMessage({ maps: await createMaps(data, canvas) });
  } catch (error) {
    self.postMessage({ error: String((error as Error)?.message ?? error) });
  }
};
