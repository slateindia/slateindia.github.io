// Ablation: what is lost when the tree ensembles are evaluated in plain double precision, as a direct JavaScript port
// would do, instead of reproducing the arithmetic of each library (float32 features, split values and sums).
// Usage: npm run ablation
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { HERE, DATA, loadEngine, readJson, writeJson } from "./lib.mjs";

/** Same tree walk as the engine, but every comparison and sum in float64. */
function naive(e, x) {
  switch (e.type) {
    case "xgb": { let m = 0; for (const tr of e.trees) { let i = 0; while (tr.l[i] !== -1) i = x[tr.f[i]] < tr.t[i] ? tr.l[i] : tr.r[i]; m += tr.t[i]; }
      return 1 / (1 + Math.exp(-(m + Math.log(e.base_score / (1 - e.base_score))))); }
    case "catboost": { let s = 0; for (const tr of e.trees) { let idx = 0; for (let k = 0; k < tr.f.length; k++) if (x[tr.f[k]] > tr.b[k]) idx |= 1 << k; s += tr.v[idx]; }
      return 1 / (1 + Math.exp(-(e.scale * s + e.bias))); }
    case "rf": { let s = 0; for (const tr of e.trees) { let i = 0; while (tr.l[i] !== -1) i = x[tr.f[i]] <= tr.t[i] ? tr.l[i] : tr.r[i]; s += tr.p[i]; }
      return s / e.trees.length; }
  }
}

/** XGBoost with the float32 comparisons and sums of the library, but the base margin added last and the logistic function in float64. */
const f32 = Math.fround;
function baseLast(e, x) {
  let m = 0; for (const tr of e.trees) { let i = 0; while (tr.l[i] !== -1) i = f32(x[tr.f[i]]) < tr.t[i] ? tr.l[i] : tr.r[i]; m = f32(m + tr.t[i]); }
  return f32(1 / (1 + Math.exp(-f32(m + f32(Math.log(e.base_score / (1 - e.base_score)))))));
}

const eng = await loadEngine();
const head = readJson(path.join(HERE, "reference.json"));
const raw = zlib.gunzipSync(fs.readFileSync(path.join(HERE, "reference.bin.gz")));
const ref = new Float64Array(raw.buffer, raw.byteOffset, raw.byteLength / 8);
const nf = head.fields.length, nc = head.cells.length;
const SLUGS = ["xgboost", "catboost", "rf", "pi_gbm"];
const order = { scores_changed: 0, max_difference: 0, operating_decisions_changed: 0, budget_decisions_changed: 0 };   // XGBoost only
const out = Object.fromEntries(SLUGS.map((m) => [m, { max_difference: 0, scores_differing_by_more_than_1e_6: 0, operating_decisions_changed: 0, budget_decisions_changed: 0, split_tests: 0, split_decisions_changed: 0, exact_ties: 0, by_feature: {} }]));
for (let i = 0; i < head.dates.length; i++) {
  const s = await eng._dayState(head.dates[i], SLUGS);                       // also converts the split arrays to float32
  for (const slug of SLUGS) {
    const m = await eng._internals.model(slug), P = m.meta.predictors, o = out[slug];
    const r = ref.subarray((i * nf + head.fields.indexOf("ml_" + slug)) * nc, (i * nf + head.fields.indexOf("ml_" + slug) + 1) * nc);
    for (let j = 0; j < nc; j++) {
      const x = P.map((k) => (Number.isFinite(s.f[k][j]) ? s.f[k][j] : 0));
      if (slug === "xgboost") {
        const b = baseLast(m.estimators[0], x), db = Math.abs(b - r[j]);
        if (db > 0) order.scores_changed++;
        if (db > order.max_difference) order.max_difference = db;
        if ((b >= m.meta.operating_cut) !== (r[j] >= m.meta.operating_cut)) order.operating_decisions_changed++;
        if ((b >= m.meta.cut5) !== (r[j] >= m.meta.cut5)) order.budget_decisions_changed++;
      }
      let v = 0; for (const e of m.estimators) v += naive(e, x) ?? eng.predictEstimator(e, x);
      v /= m.estimators.length;
      const d = Math.abs(v - r[j]);
      if (d > o.max_difference) o.max_difference = d;
      if (d > 1e-6) o.scores_differing_by_more_than_1e_6++;
      if ((v >= m.meta.operating_cut) !== (r[j] >= m.meta.operating_cut)) o.operating_decisions_changed++;
      if ((v >= m.meta.cut5) !== (r[j] >= m.meta.cut5)) o.budget_decisions_changed++;
      // a split whose outcome depends on the precision of the comparison
      if (slug !== "rf") for (const e of m.estimators) for (const tr of e.trees ?? []) {     // not counted for the forest (about 10^5 nodes per cell-day)
        if (e.type === "lgbm") continue;                                                     // LightGBM compares in float64, as the engine does
        const changed = (feature, split, exactTie) => { o.split_decisions_changed++; if (exactTie) o.exact_ties++; o.by_feature[P[feature]] = (o.by_feature[P[feature]] ?? 0) + 1; };
        if (e.type === "catboost") { o.split_tests += tr.f.length; for (let k = 0; k < tr.f.length; k++) { const a = x[tr.f[k]], b = Math.fround(a); if ((a > tr.b[k]) !== (b > tr.b[k])) changed(tr.f[k], tr.b[k], b === tr.b[k]); } }
        else for (let n = 0; n < tr.l.length; n++) if (tr.l[n] !== -1) {
          o.split_tests++;
          const a = x[tr.f[n]], b = Math.fround(a);
          if ((a < tr.t[n]) !== (b < tr.t[n])) changed(tr.f[n], tr.t[n], b === tr.t[n]);
        }
      }
    }
  }
  eng._internals.clearDays();
  process.stdout.write(`\r${i + 1}/${head.dates.length}`);
}
writeJson("ablation.json", { cell_days: head.dates.length * nc, note: "tree ensembles evaluated in float64 throughout, compared with the original libraries", models: out,
  xgboost_base_margin_last: { note: "float32 comparisons and sums as in the library, but base margin added after the trees and logistic function in float64", ...order } });
console.log("\n" + JSON.stringify(out, null, 1));
