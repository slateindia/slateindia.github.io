# Archive format

Everything the engine reads is a static file under `frontend/public/data`. No file is generated on request, so the
directory can be served by any static host or read from disk. All binary files are little-endian.

| Path | Encoding | Content |
|---|---|---|
| `rain/index.json` | JSON | `start`, `end` (ISO dates), `ncell` (4 964 land cells of the 0.25° rainfall grid), `months`: list of `[name, first day index, number of days]` |
| `rain/YYYY-MM.bin.gz` | gzip of float32 `[day][cell]` | Daily rainfall in mm for one calendar month, lossless |
| `rain/YYYY-MM.state.bin` | uint16, six blocks of `ncell` | Rainfall-event state at the start of the month (the checkpoint, see below) |
| `static/cells.json` | JSON, arrays over the 4 838 study-domain cells | `cell` (index into the rainfall grid), `lat`, `lon`, `state`, climate and terrain constants, and the precomputed constants of the infinite-slope model (`Ks`, `Zbeta`, `fsA`, `c`, `tphi`, `den`, `kernel`) |
| `models/<model>.json` | JSON | `meta` (predictor order, operating cut, budget cut) and `estimators` (trees as arrays, see below) |
| `api/threshold_params.json` | JSON | Coefficients of the rainfall thresholds |

## Rainfall-event checkpoint

A rainfall event starts on a wet day (at least 1 mm) and ends after `G` consecutive dry days. Its duration `D` and
cumulated rainfall `E` on a given day depend on all earlier days of the same event, and an event can be arbitrarily
long. The state of the event recursion is three numbers per cell: the running duration `d`, the count of consecutive
dry days `dry`, and the flag `active`.

`YYYY-MM.state.bin` stores that state as it is just before the first day of the month, for `G = 2` and then for
`G = 1`:

```
[d, G=2][dry, G=2][active, G=2][d, G=1][dry, G=1][active, G=1]      each block: ncell x uint16
```

To obtain the state on day `t` the engine reads the checkpoint of the month that contains `t` and applies the
recursion to the days of that month up to `t`:

```
wet = rain >= 1
if wet and not active: d = 0
if wet: active = true
dry = 0 if wet else (dry + 1 if active else dry)
if not wet and dry >= G: active = false
if active: d = d + 1
D = d if active else 0
```

Rainfall before the month is then needed only as far back as the longest ongoing event plus the 60-day antecedent
window. `python reference/export.py` rebuilds all checkpoints from the rainfall files and compares them with the
published ones.

## Tree ensembles

Each entry of `estimators` has a `type` and a list of `trees`. Arrays are indexed by node; `l[i] = -1` marks a leaf.

| `type` | Library | Arrays per tree | Split rule | Arithmetic reproduced by the engine |
|---|---|---|---|---|
| `xgb` | XGBoost | `l`, `r`, `f`, `t` (split value, or leaf value at a leaf) | left if `x < t` | feature, split value, leaf sum (started at the base margin, `-log(1/base_score - 1)` in float32, trees added in order) and logistic function in float32 |
| `lgbm` | LightGBM | `l`, `r`, `f`, `t`, `v` (leaf value) | left if `x <= t` | float64 throughout |
| `catboost` | CatBoost (oblivious trees) | `f`, `b` (one split per level), `v` (2^depth leaf values) | bit `k` set if `x > b[k]` | feature and border in float32, sum in float64 |
| `rf` | scikit-learn random forest | `l`, `r`, `f`, `t`, `p` (positive-class fraction of leaf) | left if `x <= t` | feature in float32, split value in float64 |
| `lr` | scikit-learn pipeline | `mean`, `scale`, `coef`, `intercept` | not applicable | float64 throughout |

An ensemble with several estimators (PI-GBM: XGBoost, LightGBM and CatBoost) is the mean of their outputs. Missing
predictor values are replaced by 0 before prediction, as in model fitting. `python reference/export.py` re-exports
every model from the fitted estimators in `reference/models` and compares the result with the published files.

## Reference output

`verification/reference.bin.gz` is the gzip of a float64 block `[date][field][cell]` written by
`reference/reference.py`; `verification/reference.json` lists the dates, the fields, the cell order and the library
versions. A value of minus infinity means that the cell is not in a rainfall event on that day.
