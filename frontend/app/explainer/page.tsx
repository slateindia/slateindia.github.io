"use client";
import { useEffect, useState } from "react";
import { Card, PageHead, Status, Table, withIntervals } from "@/components/ui";
import { get } from "@/lib/api";
import Read from "@/components/Read";

// The archived tables number the variants V0 to V4; the page numbers the same steps 1 to 5.
const VARIANT: Record<string, string> = {
  "V0 GBM ensemble": "1. Boosting ensemble", "V1 + physics features": "2. + process-based features", "V2 + source weights": "3. + source weights",
  "V3 + monotone constraints": "4. + monotone constraints", "V4 + bias adjustment (PIBE)": "5. + reporting adjustment (PIBE)",
  "Nested blend of V2, V4 and FR (exploratory)": "Nested blend of steps 3 and 5 with the frequency ratio (exploratory)",
  "V3: no adjustment": "Step 4: no adjustment", "V4a: population fixed": "Population fixed", "V4b: built-up fixed": "Built-up fraction fixed", "V4 (PIBE): both fixed": "PIBE: both fixed",
};
const named = (rows: any[]) => rows.map((r) => ({ ...r, variant: VARIANT[r.variant] ?? r.variant }));

const STEPS: [string, string][] = [
  ["Boosting ensemble", "XGBoost, LightGBM and CatBoost on 36 predictors, averaged."],
  ["Process-based features", "The TRIGRS probability of failure and the AHP index are added as predictors."],
  ["Source weights", "Large event inventories are down-weighted so that no single source dominates."],
  ["Monotone constraints", "Susceptibility cannot decrease with slope, relief, rainfall extremes or the process-based features."],
  ["Reporting adjustment", "Population and built-up fraction are used in training, then held at the national median for prediction. This is PIBE."],
];

export default function Explainer() {
  const [lad, setLad] = useState<any[] | null>(null);
  const [bias, setBias] = useState<any[] | null>(null);
  useEffect(() => { get("/api/tables/T_pibe_ladder").then(setLad).catch(() => setLad([])); get("/api/tables/T_bias_sensitivity").then(setBias).catch(() => setBias([])); }, []);
  return (
    <Read>
      <PageHead title="How PIBE is built" sub="PIBE is a process-informed, bias-adjusted ensemble. It reduces the influence of uneven reporting on the susceptibility ranking. It does not remove that bias, and it is deliberately not the model that agrees best with the catalogue." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Card title="Five steps">
          <ol>{STEPS.map(([t, d], i) => (
            <li key={t} className="relative flex gap-3 pb-4 last:pb-0">
              {i < STEPS.length - 1 && <span className="absolute bottom-0 left-[11px] top-6 w-px bg-line" />}
              <span className={`num flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full text-2xs ${i === STEPS.length - 1 ? "bg-accent text-white" : "border border-line bg-white text-muted"}`}>{i + 1}</span>
              <span><span className="block text-sm font-medium">{t}</span><span className="block text-xs leading-relaxed text-muted">{d}</span></span>
            </li>))}</ol>
          <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">All steps are validated on the same five folds of 1° spatial blocks, built from 9,608 harmonised landslide records (1995 to 2025).</p>
        </Card>
        <div className="min-w-0 space-y-4">
          <Card title="What an inventory records">
            <p className="num overflow-x-auto whitespace-nowrap rounded-md bg-paper px-2.5 py-2 text-xs">observed inventory = physical susceptibility + triggering + reporting effort</p>
            <p className="mt-2.5 max-w-[80ch] text-sm leading-relaxed">Catalogue landslides are reported where people and roads are. Population and built-up fraction therefore enter the model as descriptors of reporting effort, and are held at their national medians when the map is drawn. Built-up land is also a real conditioning factor, through road cuts and construction, so the adjustment cannot separate reporting from human disturbance exactly.</p>
          </Card>
          <Card title="What each step changes">{!lad ? <Status loading what="Loading" /> : <Table rows={named(withIntervals(lad, ["AUC", "AP"]))} cols={["variant", "AUC", "AP", "flat_top10", "LORO_NW Himalaya", "LORO_NE India", "LORO_Western Ghats", "LORO_mean"]} labels={{ AUC: "AUC (95 % interval)", AP: "AP (95 % interval)" }} />}
            <p className="mt-2 text-xs leading-relaxed text-muted">Transfer columns: AUC in a mountain region withheld from training.</p></Card>
          <Card title="Which reporting covariate is held fixed">{!bias ? <Status loading what="Loading" /> : <Table rows={named(bias)} cols={["variant", "AUC", "AP", "AUC_catalogue", "AUC_mapped", "flat_top10", "builtup_top10", "spearman_with_PIBE"]} />}
            <p className="mt-2 text-xs leading-relaxed text-muted">The adjusted variants rank the country almost identically, so the map does not depend on which reporting covariate is fixed.</p></Card>
        </div>
      </div>
    </Read>
  );
}
