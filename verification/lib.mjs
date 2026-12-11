// Shared helpers: load the compiled engine in Node and read the published archive from disk.
// The engine is the same TypeScript source the browser runs (frontend/lib/engine.ts), compiled without changes.
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DATA = path.join(HERE, "..", "frontend", "public", "data");
export const RESULTS = path.join(HERE, "results");
export const MODELS = ["lr", "rf", "xgboost", "lightgbm", "catboost", "pi_gbm"];

/** Bytes read from the archive since the last reset, split into compressed (as transferred) and decoded. */
export const io = { transferred: 0, decoded: 0, files: 0, reset() { this.transferred = 0; this.decoded = 0; this.files = 0; } };

export async function loadEngine() {
  const built = path.join(HERE, "build", "engine.js");
  if (!fs.existsSync(built)) throw new Error("Engine not compiled. Run: npm run build:engine");
  const eng = await import(pathToFileURL(built).href);
  eng.setLoader({
    json: async (rel) => { const b = fs.readFileSync(path.join(DATA, rel)); io.transferred += b.length; io.decoded += b.length; io.files++; return JSON.parse(b.toString("utf8")); },
    bin: async (rel, gz) => {
      const b = fs.readFileSync(path.join(DATA, rel)); const u = gz ? zlib.gunzipSync(b) : b;
      io.transferred += b.length; io.decoded += u.length; io.files++;
      return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
    },
  });
  return eng;
}

export const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
export const writeJson = (name, obj) => { fs.mkdirSync(RESULTS, { recursive: true }); fs.writeFileSync(path.join(RESULTS, name), JSON.stringify(obj, null, 1)); };
export const quantile = (a, q) => { const s = Float64Array.from(a).sort(); const h = (s.length - 1) * q, lo = Math.floor(h); return s[lo] + (h - lo) * ((s[Math.min(lo + 1, s.length - 1)]) - s[lo]); };
