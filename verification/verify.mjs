// Conformance test: the TypeScript engine against the Python reference (reference/reference.py) on every study-domain
// cell for the dates in dates.json. Exit code 1 if any tolerance is exceeded or any decision differs.
// Usage: npm run verify
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { HERE, DATA, MODELS, loadEngine, readJson, writeJson } from "./lib.mjs";

const TOL = { E: 1e-9, D: 0, ant30: 1e-9, A30: 1e-9, FS: 1e-9, E_G1: 1e-9, D_G1: 0, freq_margin: 1e-9, macumba_margin: 1e-9, sact_p: 1e-12,
  ml_lr: 1e-12, ml_rf: 1e-12, ml_lightgbm: 1e-12, ml_catboost: 1e-12, ml_xgboost: 6e-8, ml_pi_gbm: 6e-8 };   // XGBoost predicts in float32: one unit in the last place below 1 is 2^-24

const eng = await loadEngine();
const head = readJson(path.join(HERE, "reference.json"));
const raw = zlib.gunzipSync(fs.readFileSync(path.join(HERE, "reference.bin.gz")));
const ref = new Float64Array(raw.buffer, raw.byteOffset, raw.byteLength / 8);
const nd = head.dates.length, nf = head.fields.length, nc = head.cells.length;
const at = (i, f) => ref.subarray((i * nf + head.fields.indexOf(f)) * nc, (i * nf + head.fields.indexOf(f) + 1) * nc);
const meta = Object.fromEntries(MODELS.map((m) => [m, readJson(path.join(DATA, "models", m + ".json")).meta]));
const params = readJson(path.join(DATA, "api", "threshold_params.json"));

const FIELDS = head.fields.filter((f) => f in TOL);                                // the reference also carries diagnostics that are not engine quantities
const worst = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const identical = Object.fromEntries(FIELDS.map((f) => [f, 0]));   // cell-days on which engine and reference are bit for bit equal
const flips = { frequentist_ed: 0, macumba: 0, sact: 0, ...Object.fromEntries(MODELS.flatMap((m) => [[m + "_operating", 0], [m + "_budget", 0]])) };
let compared = 0;
// XGBoost against the correctly rounded float32 logistic function of the library's own margin (reference field ml_xgboost_cr)
const logistic = { engine_equals_correctly_rounded: 0, library_equals_correctly_rounded: 0 };
for (let i = 0; i < nd; i++) {
  const s = await eng._dayState(head.dates[i], MODELS);
  if (s.C.cell.length !== nc || s.C.cell.some((c, j) => c !== head.cells[j])) throw new Error("cell order differs");
  const mine = { E: s.f.E, D: s.f.D, ant30: s.f.ant30, A30: s.f.A30, FS: s.f.FS, E_G1: s.f.E_G1, D_G1: s.f.D_G1, freq_margin: s.freq, macumba_margin: s.mac, sact_p: s.sact,
    ...Object.fromEntries(MODELS.map((m) => ["ml_" + m, s["ml_" + m]])) };
  for (const f of FIELDS) {
    const r = at(i, f), a = mine[f];
    for (let j = 0; j < nc; j++) {
      if (a[j] === r[j]) { identical[f]++; continue; }
      if (!Number.isFinite(r[j]) && !Number.isFinite(a[j])) continue;                 // both "not in an event"
      const scale = f.startsWith("ml_") || f === "sact_p" || f.startsWith("D") ? 1 : Math.max(1, Math.abs(r[j]));
      const d = Math.abs(a[j] - r[j]) / scale;
      if (!(d <= worst[f])) worst[f] = d;
    }
  }
  const fr = at(i, "freq_margin"), mc = at(i, "macumba_margin"), sp = at(i, "sact_p");
  for (let j = 0; j < nc; j++) {
    if ((s.freq[j] >= 0) !== (fr[j] >= 0)) flips.frequentist_ed++;
    if ((s.mac[j] >= 0) !== (mc[j] >= 0)) flips.macumba++;
    if ((s.sact[j] >= params.sact.p_star) !== (sp[j] >= params.sact.p_star)) flips.sact++;
  }
  if (head.fields.includes("ml_xgboost_cr")) {
    const cr = at(i, "ml_xgboost_cr"), lib = at(i, "ml_xgboost");
    for (let j = 0; j < nc; j++) { if (s.ml_xgboost[j] === cr[j]) logistic.engine_equals_correctly_rounded++; if (lib[j] === cr[j]) logistic.library_equals_correctly_rounded++; }
  }
  for (const m of MODELS) {
    const r = at(i, "ml_" + m), a = s["ml_" + m];
    for (let j = 0; j < nc; j++) {
      if ((a[j] >= meta[m].operating_cut) !== (r[j] >= meta[m].operating_cut)) flips[m + "_operating"]++;
      if ((a[j] >= meta[m].cut5) !== (r[j] >= meta[m].cut5)) flips[m + "_budget"]++;
    }
  }
  compared += nc;
  eng._internals.clearDays();
  process.stdout.write(`\r${head.dates[i]}  ${i + 1}/${nd}`);
}
const failed = [...FIELDS.filter((f) => !(worst[f] <= TOL[f])), ...Object.keys(flips).filter((k) => flips[k] > 0)];
const report = { dates: nd, cells: nc, cell_days: compared, max_difference: worst, identical_cell_days: identical, xgboost_logistic: logistic, tolerance: TOL, decision_differences: flips, reference_libraries: head.libraries,
  node: process.version, passed: failed.length === 0, failed };
writeJson("conformance.json", report);
console.log("\n" + JSON.stringify({ cell_days: compared, max_difference: Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toExponential(2)])), decision_differences: Object.values(flips).reduce((a, b) => a + b, 0) }, null, 1));
console.log(failed.length ? "FAILED: " + failed.join(", ") : "PASSED");
process.exit(failed.length ? 1 : 0);
