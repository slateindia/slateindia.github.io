"""Figures of the SLATE engine paper, drawn from verification/results. Author: Kishan Tiwari.

Usage: python verification/figures.py     # writes verification/results/figures/fig*.png (600 dpi) and .pdf
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.collections import PatchCollection
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch, Rectangle

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "verification" / "results"
FIG = RES / "figures"
INK, MUTED, LINE, NAVY, UMBER, TEAL, GREY = "#16202b", "#5a6675", "#c9d1da", "#173f6b", "#9a5a2b", "#2a7f86", "#8792a0"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 8, "axes.edgecolor": INK, "axes.linewidth": 0.6, "axes.spines.top": False, "axes.spines.right": False,
                     "xtick.major.width": 0.6, "ytick.major.width": 0.6, "legend.frameon": False, "savefig.dpi": 600, "savefig.bbox": "tight", "pdf.fonttype": 42})
LABEL = {"frequentist_ed": "Frequentist E-D", "macumba": "MaCumBA-type", "sact": "SACT", "pi_gbm_operating": "PI-GBM, operating", "pi_gbm_budget": "PI-GBM, 5 % budget"}
COLOR = {"frequentist_ed": UMBER, "macumba": "#c9904f", "sact": TEAL, "pi_gbm_operating": "#5f89ad", "pi_gbm_budget": NAVY}
SERIES = ["sact", "frequentist_ed", "macumba", "pi_gbm_operating", "pi_gbm_budget"]


def load(name):
    return json.load(open(RES / name))


def save(fig, name):
    FIG.mkdir(parents=True, exist_ok=True)
    fig.savefig(FIG / (name + ".png"))
    fig.savefig(FIG / (name + ".pdf"))
    plt.close(fig)
    print(name)


def panel(ax, letter):
    ax.text(0.0, 1.03, "(" + letter + ")", transform=ax.transAxes, fontsize=9, fontweight="bold", va="bottom", ha="left")


# ------------------------------------------------------------------ Fig. 1 architecture
def fig_architecture():
    fig, ax = plt.subplots(figsize=(7.2, 3.9))
    ax.set_xlim(0, 100.5); ax.set_ylim(0, 56); ax.axis("off")

    def box(x, y, w, h, title, lines, fc="white", ec=INK):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.3,rounding_size=1.2", fc=fc, ec=ec, lw=0.8))
        ax.text(x + 1.3, y + h - 2.2, title, fontsize=7.4, fontweight="bold", va="top", color=INK)
        ax.text(x + 1.3, y + h - 6.4, "\n".join(lines), fontsize=6.1, va="top", color=MUTED, linespacing=1.45)

    def arrow(a, b, text=None, color=INK, ls="-"):
        ax.add_patch(FancyArrowPatch(a, b, arrowstyle="-|>", mutation_scale=8, lw=0.9, color=color, linestyle=ls, shrinkA=1, shrinkB=1))
        if text:
            ax.text((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1.2, text, fontsize=6, ha="center", va="bottom", color=color)

    ax.text(1, 54, "Offline, once", fontsize=7, color=MUTED)
    ax.text(37, 54, "Static file host", fontsize=7, color=MUTED)
    ax.text(74, 54, "Browser, per query", fontsize=7, color=MUTED)
    box(0.5, 31, 26, 21, "Model fitting (Python)", ["daily gridded rainfall 1991-2025", "threshold and TRIGRS constants", "LR, RF, XGBoost, LightGBM,", "CatBoost, PI-GBM"])
    box(37, 31, 26, 21, "Published archive", ["rain/*.bin.gz  monthly rainfall", "rain/*.state.bin  checkpoints", "models/*.json  trees as arrays", "static/cells.json  cell constants"], fc="#e9eff5", ec=NAVY)
    box(73.5, 31, 26, 21, "Engine (TypeScript)", ["runs in a Web Worker", "event state from checkpoint", "features, thresholds, stability", "trees in library arithmetic"])
    box(0.5, 3, 26, 19, "Reference (Python)", ["same archive, original libraries", "event state by 730-day replay", "48 dates, 4 838 cells, 16 fields"])
    box(37, 3, 26, 19, "Conformance test", ["engine compiled for Node.js", "tolerance per quantity", "zero differing decisions required"], fc="#f4ecdc", ec=UMBER)
    box(73.5, 3, 26, 19, "Batch runs (Node.js)", ["benchmark", "precision ablation", "retrospective 1991-2025:", "61.8 million cell-days"])
    arrow((27.3, 41.5), (36.2, 41.5), "export")
    arrow((63.8, 41.5), (72.7, 41.5), "HTTP GET")
    arrow((50, 30.4), (50, 22.6))
    arrow((27.3, 12.5), (36.2, 12.5), "expected")
    arrow((72.7, 12.5), (63.8, 12.5), "computed")
    arrow((86.5, 30.4), (86.5, 22.6), color=MUTED, ls="--")
    arrow((13.5, 30.4), (13.5, 22.6), color=MUTED, ls="--")
    save(fig, "fig1_architecture")


# ------------------------------------------------------------------ Fig. 2 cost of one national day
def fig_cost():
    b = load("benchmark.json")
    rows = b["rows"]
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(7.2, 2.9), gridspec_kw={"width_ratios": [1.25, 1], "wspace": 0.95})
    x = np.array([np.datetime64(r["date"]) for r in rows])
    for key, lab, c, mk in [("full_bytes", "replay from first day of archive", GREY, "s"), ("window_bytes", "fixed 730-day window", UMBER, "^"), ("rain_bytes", "monthly checkpoint (engine)", NAVY, "o")]:
        a1.scatter(x, [r[key] / 1e6 for r in rows], s=11, color=c, marker=mk, label=lab, linewidths=0)
    a1.set_yscale("log"); a1.set_ylim(0.03, 400)
    a1.set_ylabel("Rainfall data fetched for one national day (MB)"); a1.set_xlabel("Queried date")
    a1.legend(loc="lower right", fontsize=6.8, handletextpad=0.2)
    a1.set_xticks([np.datetime64(str(y)) for y in range(1995, 2026, 10)]); a1.set_xticklabels([str(y) for y in range(1995, 2026, 10)])
    panel(a1, "a")
    light = "#b7c8d8"
    stages = [("Event state and 27 features", float(np.median([r["features_ms"] for r in rows])), GREY)]
    for m, n, c in [("lr", "Logistic regression", light), ("lightgbm", "LightGBM, 400 trees", light), ("xgboost", "XGBoost, 400 trees", light), ("catboost", "CatBoost, 500 trees", light),
                    ("pi_gbm", "PI-GBM, 1 300 trees", NAVY), ("rf", "Random forest, 500 trees", light)]:
        stages.append((n, b["models"][m]["ms"]["median"], c))
    y = np.arange(len(stages))[::-1]
    a2.barh(y, [s[1] for s in stages], color=[s[2] for s in stages], height=0.62)
    for yi, s in zip(y, stages):
        a2.text(s[1] + 8, yi, ("%.0f" if s[1] >= 10 else "%.1f") % s[1], va="center", fontsize=7, color=INK)
    a2.set_yticks(y); a2.set_yticklabels([s[0] for s in stages]); a2.tick_params(axis="y", length=0)
    a2.set_xlabel("Median time, 4 838 cells (ms)"); a2.set_xlim(0, 470)
    panel(a2, "b")
    save(fig, "fig2_cost")


# ------------------------------------------------------------------ Fig. 3 conformance and ablation
def fig_conformance():
    c, ab = load("conformance.json"), load("ablation.json")["models"]
    names = {"E": "E", "D": "D", "ant30": "A30 (antecedent)", "FS": "factor of safety", "freq_margin": "E-D margin", "macumba_margin": "MaCumBA margin", "sact_p": "SACT probability",
             "ml_lr": "LR", "ml_lightgbm": "LightGBM", "ml_rf": "RF", "ml_catboost": "CatBoost", "ml_xgboost": "XGBoost", "ml_pi_gbm": "PI-GBM"}
    fig, ax = plt.subplots(figsize=(7.2, 3.0))
    floor = 1e-18
    keys = list(names)
    y = np.arange(len(keys))[::-1]
    pos = dict(zip(keys, y))
    ax.scatter([max(c["max_difference"][k], floor) for k in keys], y, s=26, color=NAVY, zorder=3, label="engine (library arithmetic)")
    nv = {"ml_rf": ab["rf"], "ml_catboost": ab["catboost"], "ml_xgboost": ab["xgboost"], "ml_pi_gbm": ab["pi_gbm"]}
    ax.scatter([o["max_difference"] for o in nv.values()], [pos[k] for k in nv], s=26, marker="D", color=UMBER, zorder=3, label="same trees in float64 throughout")
    for k, o in nv.items():
        ax.plot([max(c["max_difference"][k], floor), o["max_difference"]], [pos[k], pos[k]], color=LINE, lw=0.8, zorder=1)
        changed = o["operating_decisions_changed"] + o["budget_decisions_changed"]
        if changed:
            ax.text(o["max_difference"] * 3, pos[k], "%d alert decisions changed" % changed, va="center", fontsize=6.8, color=UMBER)
    for k in keys:
        if c["max_difference"][k] == 0:
            ax.text(floor * 3, pos[k], "identical", va="center", fontsize=6.8, color=NAVY)
    for eps, lab in [(2.220446049250313e-16, "float64 epsilon"), (1.1920928955078125e-07, "float32 epsilon")]:
        ax.axvline(eps, color=GREY, lw=0.6, ls=":")
        ax.text(eps, len(keys) - 0.35, lab, fontsize=6.5, color=GREY, ha="center")
    ax.set_xscale("log"); ax.set_xlim(floor / 3, 3e4)
    ax.set_yticks(y); ax.set_yticklabels([names[k] for k in keys]); ax.tick_params(axis="y", length=0)
    ax.set_xlabel("Largest difference from reference over " + format(c["cell_days"], ",").replace(",", " ") + " cell-days")
    ax.legend(loc="upper right", fontsize=6.8, bbox_to_anchor=(1.0, 0.93))
    save(fig, "fig3_conformance")


# ------------------------------------------------------------------ Fig. 4 retrospective maps
def fig_maps():
    r = load("retrospective.json")
    st = json.load(open(ROOT / "frontend" / "public" / "data" / "states.geojson"))
    lat, lon = np.array(r["lat"]), np.array(r["lon"])
    mean = {m: np.mean([r["annual"][str(y)][i] for y in r["years"]], 0) for i, m in enumerate(r["methods"])}
    show = [("frequentist_ed", "E-D threshold exceeded", 200), ("sact", "SACT threshold exceeded", 200), ("pi_gbm_operating", "PI-GBM, operating cut", 200), ("pi_gbm_budget", "PI-GBM, 5 % budget cut", 40)]
    fig, axes = plt.subplots(1, 4, figsize=(7.2, 2.75), gridspec_kw={"wspace": 0.04})
    cmap = matplotlib.colors.LinearSegmentedColormap.from_list("sand", ["#f4ecdc", "#e3c690", "#c9904f", "#9a5a2b", "#5c2e13"])
    for ax, (m, title, vmax), letter in zip(axes, show, "abcd"):
        pc = PatchCollection([Rectangle((x - 0.125, y - 0.125), 0.25, 0.25) for x, y in zip(lon, lat)], cmap=cmap, linewidths=0)
        pc.set_array(np.minimum(mean[m], vmax)); pc.set_clim(0, vmax)
        ax.add_collection(pc)
        for f in st["features"]:
            g = f["geometry"]
            for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
                xy = np.array(p[0])
                ax.plot(xy[:, 0], xy[:, 1], color=INK, lw=0.2, alpha=0.55)
        ax.set_xlim(67.5, 98); ax.set_ylim(6, 37.5); ax.set_aspect(1 / np.cos(np.radians(22))); ax.axis("off")
        ax.set_title("(" + letter + ") " + title, fontsize=6.4, loc="left", pad=3)
        cb = fig.colorbar(pc, ax=ax, orientation="horizontal", fraction=0.04, pad=0.02, shrink=0.8, extend="max")
        cb.set_label("days per year", fontsize=6.3)
        cb.ax.tick_params(labelsize=6.3, length=2); cb.outline.set_linewidth(0.4)
    save(fig, "fig4_maps")


# ------------------------------------------------------------------ Fig. 5 annual and monthly series
def fig_series():
    s = load("retrospective_summary.json")
    yr = [a["year"] for a in s["annual"]]
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(7.2, 2.9), gridspec_kw={"width_ratios": [1.6, 1], "wspace": 0.8})
    a1.axvspan(2006.5, 2012.5, color="#e9eff5", lw=0)
    a1.text(2009.5, 35.4, "model fitting\n2007-2012", ha="center", va="top", fontsize=6.5, color=MUTED)
    ends = {}
    for m in SERIES:
        v = [100 * a[m] for a in s["annual"]]
        a1.plot(yr, v, color=COLOR[m], lw=1.1)
        ends[m] = v[-1]
    # direct labels, nudged apart where two series end close together
    ypos = {"sact": ends["sact"] + 1.3, "frequentist_ed": ends["frequentist_ed"] - 1.3, "macumba": ends["macumba"] + 1.3, "pi_gbm_operating": ends["pi_gbm_operating"] - 1.5, "pi_gbm_budget": ends["pi_gbm_budget"]}
    for m in SERIES:
        a1.text(2025.5, ypos[m], LABEL[m], fontsize=6.5, va="center", color=COLOR[m], clip_on=False)
    a1.set_xlim(1991, 2025); a1.set_ylim(0, 36); a1.set_ylabel("Share of cell-days on alert (%)"); a1.set_xlabel("Year")
    panel(a1, "a")
    rain = s["rainfall"]["annual_mm"]
    ax = a1.inset_axes([0, 0, 1, 0.16], sharex=a1)
    ax.bar(yr, [rain[str(y)] - 800 for y in yr], bottom=800, color=GREY, alpha=0.35, width=0.7)
    ax.set_ylim(800, 1300); ax.axis("off")
    a1.text(1991.6, 6.3, "annual rainfall, 926 to 1 264 mm (bars)", fontsize=6.3, color=GREY)
    mo = np.arange(1, 13)
    for m in SERIES:
        a2.plot(mo, [100 * a[m] for a in s["monthly"]], color=COLOR[m], lw=1.1, marker="o", ms=2.2)
    a2.set_xticks(mo); a2.set_xticklabels(list("JFMAMJJASOND")); a2.set_xlabel("Month"); a2.set_ylabel("Share of cell-days on alert (%)"); a2.set_ylim(0, 70)
    panel(a2, "b")
    save(fig, "fig5_series")


if __name__ == "__main__":
    fig_architecture(); fig_cost(); fig_conformance(); fig_maps(); fig_series()
