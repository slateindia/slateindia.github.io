"""Summary statistics of the 35-year retrospective (verification/results/retrospective.json). Author: Kishan Tiwari.

Usage: python verification/summarize.py     # writes verification/results/retrospective_summary.json
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

RES = Path(__file__).resolve().parent / "results"
CAL = (2007, 2012)   # training and calibration years of the nowcast models


def theil_sen(x, y):
    """Median of pairwise slopes and the two-sided Mann-Kendall p value (normal approximation, no tie correction)."""
    i, j = np.triu_indices(len(x), 1)
    slope = np.median((y[j] - y[i]) / (x[j] - x[i]))
    s = np.sign(y[j] - y[i]).sum()
    n = len(x)
    var = n * (n - 1) * (2 * n + 5) / 18
    z = (s - np.sign(s)) / np.sqrt(var)
    from math import erfc, sqrt
    return float(slope), float(erfc(abs(z) / sqrt(2)))


def event_lengths(R):
    """Longest rainfall event per cell and per day over the whole archive: the look-back an exact event state needs."""
    res = {}
    for gap in (2, 1):
        n = R.shape[1]
        d = np.zeros(n, int); dry = np.zeros(n, int); act = np.zeros(n, bool); mx = np.zeros(n, int); daymax = []
        for t in range(R.shape[0]):
            w = R[t] >= 1.0
            d[w & ~act] = 0; act |= w
            dry = np.where(w, 0, np.where(act, dry + 1, dry)); act &= ~(~w & (dry >= gap)); d = np.where(act, d + 1, d)
            cur = np.where(act, d, 0); mx = np.maximum(mx, cur); daymax.append(cur.max())
        daymax = np.array(daymax)
        res[f"G{gap}"] = {"longest_event_days": int(mx.max()), "cells_with_event_over_90_days": int((mx > 90).sum()),
                          "share_of_days_with_an_event_over_90_days": float((daymax > 90).mean()), "median_of_daily_longest_event": float(np.median(daymax))}
    return res


def main():
    r = json.load(open(RES / "retrospective.json"))
    M, years, n = r["methods"], r["years"], len(r["cell"])
    d = pd.DataFrame(r["daily"], columns=r["daily_columns"])
    d["date"] = pd.to_datetime(d.date)
    d["year"], d["month"] = d.date.dt.year, d.date.dt.month
    share = d[["cells_in_event"] + M].div(n)
    out = {"days": len(d), "cells": n, "cell_days": len(d) * n, "seconds": r["seconds"], "processes": r["processes"], "cpu": r["cpu"], "methods": {}}
    out["cells_in_event_share"] = float(share.cells_in_event.mean())
    annual = share.groupby(d.year).mean()
    monthly = share.groupby(d.month).mean()
    jjas = d.month.between(6, 9)
    for m in M:
        slope, p = theil_sen(np.array(years, float), annual[m].values)
        cal = annual.loc[CAL[0]:CAL[1], m].mean()
        cell_mean = np.mean([r["annual"][str(y)][M.index(m)] for y in years], 0)      # mean alert days per year, per cell
        out["methods"][m] = {
            "share_of_cell_days": float(share[m].mean()), "share_jjas": float(share.loc[jjas, m].mean()), "share_outside_jjas": float(share.loc[~jjas, m].mean()),
            "share_of_alerts_in_jjas": float(d.loc[jjas, m].sum() / d[m].sum()),
            "annual_min": [int(annual[m].idxmin()), float(annual[m].min())], "annual_max": [int(annual[m].idxmax()), float(annual[m].max())],
            "calibration_years_share": float(cal), "outside_calibration_share": float(annual.drop(index=range(CAL[0], CAL[1] + 1))[m].mean()),
            "trend_per_decade": slope * 10, "trend_p": p,
            "cell_alert_days_per_year": {q: float(np.quantile(cell_mean, v)) for q, v in [("p05", .05), ("median", .5), ("p95", .95), ("max", 1)]},
            "peak_month": int(monthly[m].idxmax()), "peak_month_share": float(monthly[m].max()),
            "max_day": [str(d.date[d[m].idxmax()].date()), float(share[m].max())],
        }
    f, b, both = d.frequentist_ed.sum(), d.pi_gbm_budget.sum(), d.both.sum()
    out["tiers"] = {"budget_alerts_with_threshold_exceeded": float(both / b), "threshold_exceedances_with_budget_alert": float(both / f),
                    "reduction_of_alerted_cell_days_by_second_tier": float(1 - both / f)}
    # annual alert shares against rainfall over the same cells (monsoon variability), read from the published archive
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "reference"))
    from reference import Archive
    A = Archive()
    rain = pd.Series(A.rain[:, np.asarray(r["cell"])].mean(1), index=pd.date_range(A.index["start"], periods=A.ndays))
    ann_rain = rain.groupby(rain.index.year).sum()
    jjas_rain = rain[rain.index.month.isin([6, 7, 8, 9])].groupby(lambda t: t.year).sum()
    out["rainfall"] = {"annual_mm": ann_rain.round(1).to_dict(), "jjas_mm": jjas_rain.round(1).to_dict(),
                       "spearman_with_annual_rainfall": {m: float(annual[m].corr(ann_rain, method="spearman")) for m in M},
                       "spearman_with_jjas_rainfall": {m: float(annual[m].corr(jjas_rain, method="spearman")) for m in M},
                       "driest_years": ann_rain.nsmallest(5).round(0).to_dict(), "wettest_years": ann_rain.nlargest(5).round(0).to_dict()}
    out["event_lengths"] = event_lengths(A.rain[:, np.asarray(r["cell"])])
    st = pd.Series(r["state"])
    by_state = pd.DataFrame({m: pd.Series(np.mean([r["annual"][str(y)][M.index(m)] for y in years], 0)).groupby(st.values).mean() for m in M})
    by_state["cells"] = st.value_counts()
    out["states"] = by_state.sort_values("pi_gbm_budget", ascending=False).round(2).reset_index(names="state").to_dict("records")
    out["annual"] = annual.round(5).reset_index().to_dict("records")
    out["monthly"] = monthly.round(5).reset_index().to_dict("records")
    json.dump(out, open(RES / "retrospective_summary.json", "w"), indent=1)
    short = {k: v for k, v in out.items() if k in ("tiers", "event_lengths")}
    print(json.dumps(short, indent=1))
    print(by_state.sort_values("pi_gbm_budget", ascending=False).round(1).head(12).to_string())
    print(annual.round(4).to_string())


if __name__ == "__main__":
    main()
