# How to reproduce the results

Every number and figure of the engine paper comes from the scripts in `verification/` and `reference/`. They read
only files that are in this repository.

## Requirements

| Task | Software | Time on a 2020 laptop (8 cores) | Memory |
|---|---|---|---|
| Use the application | A current browser (Chrome, Edge, Firefox or Safari) | About 1 s per national map | Below 1 GB |
| Build the site, run the conformance test, benchmark and ablation | Node.js 20 or later | 1 to 10 min each | Below 2 GB |
| 35-year retrospective | Node.js 20 or later | 14 min on 12 processes | About 0.5 GB per process |
| Rebuild the reference output, check the archive, draw the figures | Python 3.9 with the packages in `reference/requirements.txt` | 5 to 15 min each | About 4 GB |

No GPU, database or server process is needed. The repository takes about 300 MB on disk.

## Install

```bash
git clone https://github.com/slateindia/slateindia.github.io.git
cd slateindia.github.io
npm --prefix frontend ci                       # TypeScript compiler and the site's dependencies
python -m pip install -r reference/requirements.txt
```

## 1. Conformance test

```bash
npm run verify
```

Compiles `frontend/lib/engine.ts` without changes for Node.js and compares it with `verification/reference.bin.gz` on
48 dates and all 4 838 cells (232 224 cell-days, 16 quantities). The script prints the largest difference per quantity,
the number of cell-days on which engine and reference are equal bit for bit and the number of differing decisions, writes `verification/results/conformance.json` and exits with code 1 if a
tolerance is exceeded or any decision differs. The same command runs on every push (`.github/workflows/verify.yml`).

To rebuild the reference itself with the original libraries:

```bash
python reference/reference.py                  # writes verification/reference.bin.gz
python reference/reference.py 2018-08-16       # summary of one day
```

## 2. Archive derivation

```bash
python reference/export.py
```

Rebuilds the 420 monthly checkpoints from the rainfall files and re-exports the six models from the fitted estimators
in `reference/models`, then compares both with the published files.

## 3. Precision ablation

```bash
npm run ablation
```

Evaluates the tree ensembles in float64 throughout and counts scores and alert decisions that differ from the
libraries (`verification/results/ablation.json`). A second variant keeps the float32 comparisons and sums of XGBoost
but adds the base margin after the trees and takes the logistic function in float64, to show what the order of
operations alone changes.

## 4. Benchmark

```bash
npm run benchmark
```

Data fetched and time per national day for the 48 dates, for the engine and for two replay baselines
(`verification/results/benchmark.json`). Timings depend on the machine; byte counts do not.

## 5. Retrospective, 1991 to 2025

```bash
npm run retrospective                          # all 12 784 days
node verification/retrospective.mjs 2018 2018  # one year only, about 1.5 min
python verification/summarize.py               # statistics quoted in the paper
python verification/figures.py                 # figures
```

## Tutorial: use the engine outside the browser

The engine has no dependency on the interface. `verification/lib.mjs` loads it in Node.js and points it at the archive
on disk:

```js
import { loadEngine } from "./verification/lib.mjs";

const engine = await loadEngine();                                  // after: npm run build:engine
const day = await engine._dayState("2018-08-16", ["pi_gbm"]);       // every study-domain cell on one day
const meta = (await engine._internals.model("pi_gbm")).meta;

let alerts = 0;
for (let j = 0; j < day.n; j++) if (day.ml_pi_gbm[j] >= meta.cut5) alerts++;
console.log(alerts);                                                // 637

// the same routes the interface calls
const cell = await engine.route("/api/analyze", { lat: 30.73, lon: 79.07, date: "2013-06-17" });
```

`day.f` holds the feature arrays (`E`, `D`, `ant30`, `FS`, ...), `day.freq`, `day.mac` and `day.sact` the threshold
margins and probability, and `day.C` the cell table. Save the snippet as a `.mjs` file in the repository root and run
it with `node`.

## Tutorial: add rainfall for a new month

1. Append the month to `rain/index.json` and write `rain/YYYY-MM.bin.gz` (gzip of float32 `[day][cell]`, cell order of
   the existing files).
2. Write the checkpoint with `event_states` and `checkpoint_bytes` from `reference/export.py`.
3. Run `python reference/export.py` and `npm run verify`.

The formats are specified in [DATA_FORMAT.md](DATA_FORMAT.md).
