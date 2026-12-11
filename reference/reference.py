"""Python reference implementation for SLATE. Author: Kishan Tiwari.

Reads the same published archive as the browser engine (frontend/public/data) but computes everything with the
original numerical libraries (NumPy, scikit-learn, XGBoost, LightGBM, CatBoost) and with a different algorithm for the
rainfall-event state (a sliding 730-day window instead of monthly checkpoints). Agreement between this reference and
the TypeScript engine is therefore an independent check of the engine.

Usage (from the repository root):
    python reference/reference.py                 # writes verification/reference.bin.gz for the dates in verification/dates.json
    python reference/reference.py 2018-08-16      # prints a summary for one date
"""
import gzip
import json
import sys
from pathlib import Path

import catboost
import joblib
import lightgbm
import numpy as np
import pandas as pd
import sklearn
import xgboost

sys.path.insert(0, str(Path(__file__).resolve().parent))
import science as sc  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "frontend" / "public" / "data"
MODELS = ["lr", "rf", "xgboost", "lightgbm", "catboost", "pi_gbm"]
FIELDS = ["E", "D", "ant30", "A30", "FS", "E_G1", "D_G1", "freq_margin", "macumba_margin", "sact_p"] + ["ml_" + m for m in MODELS] + ["ml_xgboost_cr"]


class Archive:
    """The published rainfall archive: monthly gzip files of little-endian float32 [day x cell]."""

    def __init__(self):
        self.index = json.load(open(DATA / "rain" / "index.json"))
        self.ncell = self.index["ncell"]
        self.start = np.datetime64(self.index["start"])
        self.ndays = self.index["months"][-1][1] + self.index["months"][-1][2]
        self._rain = None

    @property
    def rain(self):
        if self._rain is None:
            R = np.empty((self.ndays, self.ncell), np.float32)
            for name, k0, n in self.index["months"]:
                R[k0:k0 + n] = np.frombuffer(gzip.decompress((DATA / "rain" / f"{name}.bin.gz").read_bytes()), "<f4").reshape(n, self.ncell)
            self._rain = R
        return self._rain

    def day_index(self, date):
        t = int((np.datetime64(date) - self.start).astype(int))
        if not 0 <= t < self.ndays:
            raise ValueError(f"{date} is outside the archive ({self.index['start']} to {self.index['end']})")
        return t


def load_cells():
    c = json.load(open(DATA / "static" / "cells.json"))
    return pd.DataFrame({k: c[k] for k in ["cell", "lat", "lon", "state", "map_mm", "rl25_1d", "rl25_3d", "slope_rep", "sand", "clay", "S"]})


def day_state(archive, cells, params, models, date):
    """All quantities for every study-domain cell on one day (same definitions as the engine's dayState)."""
    t = archive.day_index(date)
    doy = pd.Timestamp(date).dayofyear
    f = sc.features(archive.rain, t, cells, doy)
    out = {k: np.asarray(f[k], float) for k in ["E", "D", "ant30", "A30", "FS", "E_G1", "D_G1"]}
    out["freq_margin"] = sc.freq_margin(f["E"], f["D"], params["frequentist_ed"])
    out["macumba_margin"] = sc.macumba_margin(f["E_G1"], f["D_G1"], params["macumba"])
    out["sact_p"] = sc.sact_prob(f["E"], f["D"], f["ant30"], f["map_mm"], f["S"], params["sact"])
    for slug, (members, predictors) in models.items():
        X = pd.DataFrame({k: f[k] for k in predictors}).fillna(0)
        out["ml_" + slug] = np.mean([m.predict_proba(X)[:, 1] for m in members], 0)
        if slug == "xgboost":
            # Diagnostic: the correctly rounded float32 logistic function of the margin that the library itself returns.
            # Where the library's probability differs from it, the difference lies in the library's float32 exponential.
            z = members[0].predict(X, output_margin=True).astype(np.float32)
            e = np.exp(-z.astype(np.float64)).astype(np.float32)
            out["ml_xgboost_cr"] = np.float32(1) / (np.float32(1) + e)
    return out


def load_models():
    out = {}
    for slug in MODELS:
        meta = json.load(open(DATA / "models" / f"{slug}.json"))["meta"]
        out[slug] = (joblib.load(Path(__file__).resolve().parent / "models" / f"{slug}.joblib"), meta["predictors"])
    return out


def main():
    archive, cells = Archive(), load_cells()
    params = json.load(open(DATA / "api" / "threshold_params.json"))
    models = load_models()
    if len(sys.argv) > 1:
        s = day_state(archive, cells, params, models, sys.argv[1])
        p = json.load(open(DATA / "models" / "pi_gbm.json"))["meta"]
        print(sys.argv[1], "| cells in a rainfall event:", int((s["D"] > 0).sum()), "| frequentist threshold exceeded:", int((s["freq_margin"] >= 0).sum()),
              "| PI-GBM at or above the 5 % budget cut:", int((s["ml_pi_gbm"] >= p["cut5"]).sum()))
        return
    dates = json.load(open(ROOT / "verification" / "dates.json"))
    block = np.empty((len(dates), len(FIELDS), len(cells)), "<f8")
    for i, d in enumerate(dates):
        s = day_state(archive, cells, params, models, d)
        for j, k in enumerate(FIELDS):
            block[i, j] = s[k]
        print(d, flush=True)
    (ROOT / "verification" / "reference.bin.gz").write_bytes(gzip.compress(block.tobytes(), 9))
    json.dump({"dates": dates, "fields": FIELDS, "cells": cells.cell.tolist(), "dtype": "float64 little-endian, [date][field][cell]; -inf = not in a rainfall event",
               "libraries": {m.__name__: m.__version__ for m in (np, pd, sklearn, xgboost, lightgbm, catboost)}},
              open(ROOT / "verification" / "reference.json", "w"), indent=1)
    print("reference written:", block.shape)


if __name__ == "__main__":
    main()
