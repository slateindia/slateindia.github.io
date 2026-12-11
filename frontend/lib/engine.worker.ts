/// <reference lib="webworker" />
// Runs the scientific engine off the main thread so the map and controls stay responsive while a day is computed.
import { route } from "./engine";

self.onmessage = async (e: MessageEvent) => {
  const { id, path, q, body } = e.data;
  try {
    const result = await route(path, q, body);
    (self as unknown as Worker).postMessage({ id, ok: true, result });
  } catch (err: any) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: err?.message ?? String(err) });
  }
};
