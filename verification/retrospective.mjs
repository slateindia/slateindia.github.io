// 35-year retrospective: the engine is run for every day of the archive (1991-01-01 to 2025-12-31) on every
// study-domain cell. Counts of threshold exceedance and nowcast alerts are accumulated per cell and year, per cell and
// calendar month, and nationally per day. Without arguments the years are split over child processes.
// Usage: npm run retrospective            (all years, parallel)
//        node verification/retrospective.mjs 2018 2018   (one block of years, writes results/retro_parts/2018-2018.json)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RESULTS, DATA, loadEngine, readJson, writeJson } from "./lib.mjs";

export const METHODS = ["frequentist_ed", "macumba", "sact", "pi_gbm_operating", "pi_gbm_budget", "both"];  // both = frequentist E-D and PI-GBM budget
const PARTS = path.join(RESULTS, "retro_parts");
const [y0, y1] = process.argv.slice(2).map(Number);

if (y0) {                                                     // ---- worker: one block of years
  const eng = await loadEngine();
  const ix = await eng._internals.rainIndex();
  const meta = readJson(path.join(DATA, "models", "pi_gbm.json")).meta;
  const pstar = readJson(path.join(DATA, "api", "threshold_params.json")).sact.p_star;
  const out = { years: {}, daily: [] };
  let month = null;                                           // [per method: counts per cell] for the current year-month
  for (let y = y0; y <= y1; y++) {
    const ndays = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000;
    let n = 0, wet = null;
    const Y = { cell: null, month: Array.from({ length: 12 }, () => null), event_days: null };
    for (let k = 0; k < ndays; k++) {
      const date = new Date(Date.UTC(y, 0, 1 + k)).toISOString().slice(0, 10);
      if (date < ix.start || date > ix.end) continue;
      const s = await eng._dayState(date, ["pi_gbm"]);
      n = s.n;
      Y.cell ??= METHODS.map(() => new Array(n).fill(0));
      Y.event_days ??= new Array(n).fill(0);
      const mo = +date.slice(5, 7) - 1;
      Y.month[mo] ??= METHODS.map(() => new Array(n).fill(0));
      const tot = METHODS.map(() => 0); let inEvent = 0;
      for (let j = 0; j < n; j++) {
        const a = [s.freq[j] >= 0, s.mac[j] >= 0, s.sact[j] >= pstar, s.ml_pi_gbm[j] >= meta.operating_cut, s.ml_pi_gbm[j] >= meta.cut5];
        a.push(a[0] && a[4]);
        for (let m = 0; m < METHODS.length; m++) if (a[m]) { Y.cell[m][j]++; Y.month[mo][m][j]++; tot[m]++; }
        if (s.f.D[j] > 0) { Y.event_days[j]++; inEvent++; }
      }
      out.daily.push([date, inEvent, ...tot]);
      eng._internals.clearDays();
      if (k % 31 === 0) eng._internals.clearAll();              // keep memory flat: drop decoded months no longer needed
    }
    out.years[y] = Y;
    process.stdout.write(`${y} `);
  }
  fs.mkdirSync(PARTS, { recursive: true });
  fs.writeFileSync(path.join(PARTS, `${y0}-${y1}.json`), JSON.stringify(out));
} else {                                                      // ---- parent: split the years, then merge
  const years = Array.from({ length: 35 }, (_, i) => 1991 + i);
  const nproc = Math.max(1, Math.min(os.cpus().length - 2, 12));
  const per = Math.ceil(years.length / nproc);
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.ceil(years.length / per) }, (_, i) => new Promise((res, rej) => {
    const ys = years.slice(i * per, (i + 1) * per);
    fork(fileURLToPath(import.meta.url), [ys[0], ys.at(-1)]).on("exit", (c) => (c ? rej(new Error("block failed: " + ys)) : res()));
  })));
  const cells = readJson(path.join(DATA, "static", "cells.json"));
  const merged = { methods: METHODS, cell: cells.cell, lat: cells.lat, lon: cells.lon, state: cells.state, years, annual: {}, monthly: METHODS.map(() => Array.from({ length: 12 }, () => new Array(cells.cell.length).fill(0))),
    event_days: {}, daily: [] };
  for (const f of fs.readdirSync(PARTS).sort()) {
    const p = readJson(path.join(PARTS, f));
    merged.daily.push(...p.daily);
    for (const [y, Y] of Object.entries(p.years)) {
      merged.annual[y] = Y.cell; merged.event_days[y] = Y.event_days;
      Y.month.forEach((M, mo) => M && M.forEach((v, m) => v.forEach((c, j) => (merged.monthly[m][mo][j] += c))));
    }
  }
  merged.daily.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  merged.daily_columns = ["date", "cells_in_event", ...METHODS];
  merged.seconds = (Date.now() - t0) / 1000; merged.processes = nproc; merged.node = process.version; merged.cpu = os.cpus()[0].model;
  writeJson("retrospective.json", merged);
  fs.rmSync(PARTS, { recursive: true });
  console.log(`\n${merged.daily.length} days, ${cells.cell.length} cells, ${merged.seconds.toFixed(0)} s on ${nproc} processes`);
}
