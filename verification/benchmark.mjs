// Benchmark: what one national day costs in data transferred and in time, for the dates in dates.json.
// Three ways of obtaining the exact rainfall-event state are compared:
//   checkpoint  the engine (stored state at the start of the month, then replay inside the month)
//   window      a fixed 730-day replay window (the reference implementation)
//   full        replay from the first day of the archive
// Usage: npm run benchmark
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { HERE, DATA, MODELS, io, loadEngine, readJson, writeJson, quantile } from "./lib.mjs";

const eng = await loadEngine();
const I = eng._internals;
const dates = readJson(path.join(HERE, "dates.json"));
const ix = readJson(path.join(DATA, "rain", "index.json"));
const size = (rel) => fs.statSync(path.join(DATA, rel)).size;
const gz = (rel) => zlib.gzipSync(fs.readFileSync(path.join(DATA, rel))).length;      // static hosts serve JSON gzip-encoded
const dayIndex = (d) => Math.round((Date.parse(d) - Date.parse(ix.start)) / 86400000);
const monthBytes = ix.months.map(([n]) => size(`rain/${n}.bin.gz`));
const bytesFrom = (t0, t1) => ix.months.reduce((s, [, k0, n], i) => s + (k0 + n > t0 && k0 <= t1 ? monthBytes[i] : 0), 0);
const ms = async (f) => { const t = performance.now(); const r = await f(); return [performance.now() - t, r]; };

// ---- per-date cost, cold (nothing cached) and warm (the next day, with the first day's files cached)
const rows = [];
for (const d of dates) {
  I.clearAll(); io.reset();
  const [tFeat, s] = await ms(() => I.dayFeatures(d));
  const rain = { bytes: io.transferred - gz("static/cells.json") - size("rain/index.json"), files: io.files - 2 };
  const [tThr] = await ms(() => eng._dayState(d));
  const model = {};
  for (const m of MODELS) { await I.model(m); model[m] = (await ms(() => I.scoreModel(m, s.f, s.C.cell.length)))[0]; }
  const t = dayIndex(d), next = new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10);
  let warm = null;
  if (next <= ix.end) { I.clearDays(); io.reset(); const [w] = await ms(() => I.dayFeatures(next)); warm = { ms: w, bytes: io.transferred }; }
  rows.push({ date: d, features_ms: tFeat, thresholds_ms: tThr - 0, model_ms: model, rain_bytes: rain.bytes, rain_files: rain.files, longest_event_days: Math.max(...s.f.D),
    window_bytes: bytesFrom(t - 729, t), full_bytes: bytesFrom(0, t), warm });
  process.stdout.write(`\r${d}`);
}

// ---- time of the two replay baselines for the event state alone (last archive day = worst case for full replay)
async function replay(t0, t) {
  const C = await I.cells(); let active = new Uint8Array(C.cell.length), dry = new Uint16Array(C.cell.length), dur = new Uint16Array(C.cell.length);
  for (const [name, k0, n] of ix.months) {
    if (k0 + n <= t0 || k0 > t) continue;
    const u = zlib.gunzipSync(fs.readFileSync(path.join(DATA, "rain", name + ".bin.gz")));
    const R = new Float32Array(u.buffer, u.byteOffset, u.byteLength / 4);
    for (let k = Math.max(k0, t0); k <= Math.min(k0 + n - 1, t); k++) for (let j = 0; j < C.cell.length; j++) {
      const w = R[(k - k0) * ix.ncell + C.cell[j]] >= 1;
      if (w && !active[j]) dur[j] = 0;
      if (w) active[j] = 1;
      dry[j] = w ? 0 : active[j] ? dry[j] + 1 : dry[j];
      if (!w && dry[j] >= 2) active[j] = 0;
      if (active[j]) dur[j]++;
    }
  }
  return Float64Array.from(dur, (v, j) => (active[j] ? v : 0));
}
const last = dayIndex(ix.end);
I.clearAll();
const [tCheck, sLast] = await ms(() => I.dayFeatures(ix.end));
const [tWindow, dWin] = await ms(() => replay(last - 729, last));
const [tFull, dFull] = await ms(() => replay(0, last));
const same = (a, b) => a.every((v, j) => v === b[j]);

const col = (f) => rows.map(f);
const stat = (a) => ({ median: quantile(a, 0.5), p95: quantile(a, 0.95), max: Math.max(...a) });
const models = Object.fromEntries(MODELS.map((m) => {
  const j = readJson(path.join(DATA, "models", m + ".json"));
  const trees = j.estimators.reduce((s, e) => s + (e.trees?.length ?? 0), 0);
  const nodes = j.estimators.reduce((s, e) => s + (e.trees ?? []).reduce((q, tr) => q + (tr.l?.length ?? tr.v?.length ?? 0), 0), 0);
  const t = stat(col((r) => r.model_ms[m]));
  return [m, { members: j.estimators.length, trees, nodes, json_bytes: size(`models/${m}.json`), gzip_bytes: gz(`models/${m}.json`), ms: t, cells_per_second: Math.round(4838 / (t.median / 1000)) }];
}));
const report = {
  machine: { cpu: os.cpus()[0].model, node: process.version, threads_used: 1 }, dates: rows.length, cells: 4838,
  archive: { months: ix.months.length, days: last + 1, rain_bytes: monthBytes.reduce((a, b) => a + b, 0), state_bytes_per_month: size(`rain/${ix.months[0][0]}.state.bin`),
    raw_float32_bytes: (last + 1) * ix.ncell * 4, cells_gzip_bytes: gz("static/cells.json") },
  cold_day: { features_ms: stat(col((r) => r.features_ms)), rain_bytes: stat(col((r) => r.rain_bytes)), rain_files: stat(col((r) => r.rain_files)), longest_event_days: stat(col((r) => r.longest_event_days)) },
  next_day: { features_ms: stat(rows.filter((r) => r.warm).map((r) => r.warm.ms)), bytes: stat(rows.filter((r) => r.warm).map((r) => r.warm.bytes)) },
  event_state_bytes: { checkpoint: stat(col((r) => r.rain_bytes)), window_730: stat(col((r) => r.window_bytes)), full_replay: stat(col((r) => r.full_bytes)) },
  event_state_last_day: { checkpoint_all_features_ms: tCheck, window_730_ms: tWindow, full_replay_ms: tFull, window_equals_full: same(dWin, dFull), checkpoint_equals_full: same(sLast.f.D, dFull) },
  models, rows,
};
writeJson("benchmark.json", report);
const { rows: _, ...short } = report;
console.log("\n" + JSON.stringify(short, null, 1));
