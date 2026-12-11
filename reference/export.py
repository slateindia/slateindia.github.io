"""How the published archive is derived, and a check that it can be regenerated. Author: Kishan Tiwari.

Two derived products are served to the browser next to the rainfall itself:
  rain/YYYY-MM.state.bin   rainfall-event state at the start of each month (the checkpoints)
  models/<model>.json      the fitted estimators as plain arrays

This script rebuilds both from their primary material (the monthly rainfall files and the fitted estimators in
reference/models) and compares them with the published files.

Usage (from the repository root):
    python reference/export.py            # check; exit code 1 on any difference
"""
import json
import sys
import tempfile
from pathlib import Path

import joblib
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import science as sc  # noqa: E402
from reference import DATA, MODELS, Archive  # noqa: E402


def event_states(R, gap, starts):
    """State of science.running_event (duration, dry-day count, active flag) just before each day index in `starts`."""
    C = R.shape[1]
    d = np.zeros(C, int); dry = np.zeros(C, int); active = np.zeros(C, bool)
    out, want = {}, set(starts)
    for t in range(R.shape[0]):
        if t in want:
            out[t] = (d.copy(), dry.copy(), active.copy())
        w = R[t] >= sc.WET
        d[w & ~active] = 0
        active |= w
        dry = np.where(w, 0, np.where(active, dry + 1, dry))
        active &= ~(~w & (dry >= gap))
        d = np.where(active, d + 1, d)
    return out


def checkpoint_bytes(states, k0):
    """uint16 little-endian, six blocks of ncell: duration, dry days, active for G = 2, then for G = 1."""
    return b"".join(states[g][k0][i].astype("<u2").tobytes() for g in (2, 1) for i in range(3))


def export_estimator(m):
    """One fitted estimator as arrays: children, split feature, split value, leaf value."""
    n = type(m).__name__
    if n == "XGBClassifier":
        L = json.loads(m.get_booster().save_raw("json").decode())["learner"]
        trees = [{"l": t["left_children"], "r": t["right_children"], "f": t["split_indices"], "t": t["split_conditions"], "dl": t["default_left"]}
                 for t in L["gradient_booster"]["model"]["trees"]]
        return {"type": "xgb", "base_score": float(L["learner_model_param"]["base_score"].strip("[]")), "trees": trees}
    if n == "LGBMClassifier":
        dm = m.booster_.dump_model()
        assert dm["objective"].startswith("binary sigmoid:1")
        trees = []
        for ti in dm["tree_info"]:
            l, r, f, t, v = [], [], [], [], []

            def walk(node):
                i = len(l); l.append(-1); r.append(-1); f.append(-1); t.append(0.0); v.append(0.0)
                if "leaf_value" in node:
                    v[i] = node["leaf_value"]
                else:
                    assert node["decision_type"] == "<="
                    f[i], t[i] = node["split_feature"], node["threshold"]
                    l[i] = walk(node["left_child"]); r[i] = walk(node["right_child"])
                return i
            walk(ti["tree_structure"])
            trees.append({"l": l, "r": r, "f": f, "t": t, "v": v})
        return {"type": "lgbm", "trees": trees}
    if n == "CatBoostClassifier":
        with tempfile.TemporaryDirectory() as tmp:
            m.save_model(str(Path(tmp) / "m.json"), format="json")
            j = json.load(open(Path(tmp) / "m.json"))
        trees = [{"f": [s["float_feature_index"] for s in t["splits"]], "b": [s["border"] for s in t["splits"]], "v": t["leaf_values"]} for t in j["oblivious_trees"]]
        return {"type": "catboost", "scale": j["scale_and_bias"][0], "bias": j["scale_and_bias"][1][0], "trees": trees}
    if n == "RandomForestClassifier":
        trees = []
        for e in m.estimators_:
            t = e.tree_
            val = t.value[:, 0, :]
            trees.append({"l": t.children_left.tolist(), "r": t.children_right.tolist(), "f": t.feature.tolist(), "t": t.threshold.tolist(), "p": (val[:, 1] / val.sum(1)).tolist()})
        return {"type": "rf", "trees": trees}
    if n == "Pipeline":   # standard scaler followed by logistic regression
        s, lr = m.steps[0][1], m.steps[1][1]
        return {"type": "lr", "mean": s.mean_.tolist(), "scale": s.scale_.tolist(), "coef": lr.coef_[0].tolist(), "intercept": float(lr.intercept_[0])}
    raise ValueError(n)


def main():
    bad = []
    A = Archive()
    firsts = [k0 for _, k0, _ in A.index["months"]]
    states = {g: event_states(A.rain, g, firsts) for g in (2, 1)}
    for name, k0, _ in A.index["months"]:
        if checkpoint_bytes(states, k0) != (DATA / "rain" / f"{name}.state.bin").read_bytes():
            bad.append(f"checkpoint {name}")
    print(f"checkpoints: {len(firsts)} months rebuilt, {sum(b.startswith('checkpoint') for b in bad)} differ")
    for slug in MODELS:
        fitted = joblib.load(Path(__file__).resolve().parent / "models" / f"{slug}.joblib")
        rebuilt = json.loads(json.dumps([export_estimator(m) for m in fitted]))
        same = rebuilt == json.load(open(DATA / "models" / f"{slug}.json"))["estimators"]
        print(f"model {slug}: {'identical' if same else 'DIFFERENT'}")
        if not same:
            bad.append(f"model {slug}")
    print("FAILED: " + ", ".join(bad) if bad else "PASSED")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
