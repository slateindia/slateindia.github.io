"use client";
import { useEffect, useState } from "react";
import { Card, PageHead, Status } from "@/components/ui";
import { get } from "@/lib/api";
import Read from "@/components/Read";

export default function Methods() {
  const [n, setN] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/comparison").then((c) => setN(c.numbers)).catch((e) => setErr(e.message)); }, []);
  const S: [string, string][] = [
    ["1. Inventory", `${n?.n_records_raw ?? "…"} raw records from 13 sources were harmonised to ${n?.n_records_clean ?? "…"} records (${n?.year_min ?? ""}-${n?.year_max ?? ""}). The susceptibility subset keeps rainfall-type failures located within 5 km; the threshold subset keeps rainfall-triggered failures with an exact date and location within 25 km.`],
    ["2. Predictor data", "36 open predictors at 0.05°: terrain (Copernicus GLO-90), rainfall climatology (IMD 1991-2025), soil (SoilGrids 2.0), land cover (WorldCover 2021), tectonics (GEM faults, USGS ComCat), lithology (Generalized Geology of the World), and WorldPop 2020 as a reporting covariate only."],
    ["3. Susceptibility modelling", `AHP, FR, Monte Carlo TRIGRS, LR, RF, XGBoost, LightGBM and CatBoost with identical predictors, five 1° spatial-block folds and fixed hyperparameters. Cells without a record are unlabelled background (positive-unlabelled framing); recorded-positive fraction ${n?.prev_pct ?? "…"} %.`],
    ["4. PIBE", "GBM ensemble plus process-based features, source weights, monotone constraints and a reporting-covariate adjustment. The page on how PIBE is built gives the steps."],
    ["5. Temporal label-leakage control", `S is PIBE retrained only on landslide records dated 2012 or earlier (${n?.pre_pos ?? "…"} cells), predicted spatially out-of-fold and frozen. Predictor layers are not historically reconstructed, so "label leakage controlled" ≠ "full historical hindcast". S shares 2007-2012 labels with the calibration period by design.`],
    ["6. Rainfall event definition", "Each IMD 0.25° cell-day: an event starts on a wet day (≥ 1 mm) and ends after G = 2 consecutive dry days. E is event rainfall to date, D the days since the event start, A30 the rainfall in the 30 days before the event start."],
    ["7. Threshold modelling", "Published I-D thresholds applied unchanged; frequentist E-D threshold at the 5 % non-exceedance level (T5); MaCumBA-type I-D with optimised gap (G = 1); daily TRIGRS; SACT, an event-conditional logistic threshold on E, D, A30, MAP and S, whose S coefficient is not distinguishable from zero."],
    ["8. ML nowcasting", "LR, RF, XGBoost, LightGBM and CatBoost on 22 daily predictors; PI-GBM averages the three GBMs with the daily TRIGRS FS added. Negatives undersampled 20:1 in training; operating cuts from year-grouped inner out-of-fold predictions."],
    ["9. Validation", `Calibration 2007-2012; temporal holdout 2013-2025 (${n?.n_test_days ?? "…"} cell-days, ${n?.n_test_pos ?? "…"} landslide days). Cell-block bootstrap intervals; event-only scoring as a check.`],
    ["10. Event hindcasts", "Kerala 2018 and Himachal Pradesh 2023, with inventories never used in calibration or in S. Single-event demonstrations."],
    ["11. Limitations", "The main dated catalogue (NASA GLC) ends in 2016; locations uncertain by up to 25 km; background contains unreported landslides; daily 0.25° rainfall misses sub-daily bursts; TRIGRS parameters assumed; each hindcast is a single event."],
  ];
  // years of rainfall record on a common scale: calibration, the dated test catalogue, and the years without one
  const SPANS: [string, string, number, string, string][] = [
    ["2007 to 2012", "Calibration", 6, "bg-[#b7c8d8]", "Thresholds and nowcasts are fitted here."],
    ["2013 to 2016", "Test", 4, "bg-accent", "376 of the 377 dated landslide days of the test period."],
    ["2017 to 2025", "Test, almost without labels", 9, "border border-line bg-paper", "One landslide day: the main dated catalogue (NASA GLC) ends in 2016."],
  ];
  return (
    <Read>
      <PageHead title="Methods" sub="A summary of how the study behind this application was carried out. Every definition used in the tools follows it." />
      <Card title="In plain words" className="mb-4">
        <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
          <li><b className="font-medium">Susceptibility</b> says where slopes are prone to fail, whatever the weather. It is a fixed map, built from terrain, soil, rock, land cover and past landslides.</li>
          <li>A <b className="font-medium">rainfall threshold</b> is a line on a plot of rain against duration: rain above the line resembles the rain that preceded past landslides.</li>
          <li>A <b className="font-medium">nowcast</b> is a machine-learning model that scores every rainfall cell every day; a high score means the day looks like past landslide days.</li>
          <li>Abbreviations: AHP (expert-weighted index), FR (frequency ratio), TRIGRS (physics-based slope stability), LR, RF and GBM (machine-learning models), PIBE (the bias-adjusted susceptibility map), SACT (a threshold that also uses climate, antecedent rain and susceptibility), PI-GBM (the nowcast with physics-based inputs).</li>
        </ul>
      </Card>
      <Card title="Calibration and test periods">
        <div className="flex gap-1">{SPANS.map(([y, l, w, c, d]) => (
          <div key={y} style={{ flex: w }} className="min-w-0">
            <div className={`h-3 rounded-sm ${c}`} />
            <div className="mt-2 text-xs font-medium">{l}</div>
            <div className="num text-2xs text-muted">{y}</div>
            <p className="mt-1 hidden text-xs leading-relaxed text-muted sm:block">{d}</p>
          </div>))}</div>
      </Card>
      <Status loading={!n && !err} error={err} what="Loading the study's numbers" />
      {n && <div className="mt-4 rounded-md border border-line bg-white px-4 md:columns-2 md:gap-10">
        {S.map(([t, b]) => (
          <section key={t} className="break-inside-avoid border-b border-line py-4 last:border-b-0">
            <h2 className="text-sm font-semibold">{t.replace(/^\d+\. /, "")}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{b}</p>
          </section>))}
      </div>}
    </Read>
  );
}
