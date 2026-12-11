"use client";
import { useEffect, useState } from "react";
import { Card, Intervals, MODEL_NAMES, PageHead, Status, Table, withIntervals } from "@/components/ui";
import { get } from "@/lib/api";
import Read from "@/components/Read";

const LADDER = ["V0", "V1", "V2", "V3", "PIBE"];   // the steps that lead to PIBE, shown as a group
const INTERVAL = { AUC: "AUC (95 % interval)", AP: "AP (95 % interval)", TSS: "TSS (95 % interval)", POD5: "POD at 5 % budget (95 % interval)" };

export default function Comparison() {
  const [c, setC] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/comparison").then(setC).catch((e) => setErr(e.message)); }, []);
  if (!c) return <Read><Status loading={!err} error={err} what="Loading the validation tables" /></Read>;
  const ci = Object.fromEntries(c.T_threshold_ci.filter((r: any) => r.block === "cell").map((r: any) => [r.method, r]));
  const thr = c.T_threshold_skill.map((r: any) => ({ ...r, ...Object.fromEntries(Object.entries(ci[r.method] ?? {}).filter(([k]) => k !== "method")) }));
  const tk = Object.fromEntries(c.T_topk.map((r: any) => [r.model, r]));
  const all = c.T_susc_cv.map((r: any) => ({ ...r, ...(tk[r.model] ?? {}) }));
  // single models first, then the ladder from the boosting ensemble to PIBE, then the exploratory blend
  const order = [...all.filter((r: any) => !LADDER.includes(r.model) && r.model !== "Blend"), ...LADDER.map((m) => all.find((r: any) => r.model === m)).filter(Boolean), ...all.filter((r: any) => r.model === "Blend")];
  const susc = order.map((r: any) => ({ ...r, model: MODEL_NAMES[r.model] ?? r.model, _first: r.model === "V0", _strong: r.model === "PIBE" }));
  const plot = (rows: any[], name: string, k: string) => rows.filter((r) => r[k] != null).map((r) => ({ label: String(r[name]).replace(" (proposed)", ""), v: r[k], lo: r[`${k}_lo`], hi: r[`${k}_hi`],
    strong: r._strong || /proposed/.test(r[name]), rule: r._first || r[name] === "Frequentist E-D (T5)" || r[name] === "LR" }));
  const ev = c.event_only;
  return (
    <Read>
      <PageHead title="Model comparison" sub="Point estimates with 95 % intervals from a block bootstrap. Among the tree ensembles the differences fall within the intervals, so no model is ranked as definitively superior." />
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card title="Susceptibility: area under the ROC curve"><Intervals rows={plot(susc, "model", "AUC")} domain={[0.75, 1]} ticks={[0.8, 0.85, 0.9, 0.95, 1]} /></Card>
          <Card title="Susceptibility: average precision"><Intervals rows={plot(susc, "model", "AP")} domain={[0, 0.8]} ticks={[0, 0.2, 0.4, 0.6, 0.8]} /></Card>
          <Card title="Rainfall triggering: true skill statistic, 2013 to 2025"><Intervals rows={plot(thr, "method", "TSS")} domain={[0, 0.8]} ticks={[0, 0.2, 0.4, 0.6, 0.8]} /></Card>
          <Card title="Rainfall triggering: detection at the 5 % alert budget"><Intervals rows={plot(thr, "method", "POD5")} domain={[0, 0.6]} ticks={[0, 0.2, 0.4, 0.6]} /></Card>
        </div>
        <p className="max-w-[80ch] text-xs leading-relaxed text-muted">Susceptibility: five-fold cross-validation on 1° spatial blocks. The rows from "Boosting ensemble" to PIBE add one component at a time; PIBE trades some agreement with the catalogue for less dependence on where landslides are reported. Rainfall triggering: thresholds first, then the machine-learning nowcasts; the holdout is dominated by events of 2013 to 2016.</p>
        <Card title="Susceptibility metrics"><Table rows={withIntervals(susc, ["AUC", "AP"])} cols={["model", "AUC", "AP", "precision_top1", "recall_top5", "flat_top10"]} labels={INTERVAL} /></Card>
        <Card title="Susceptibility AUC by source of the landslide records"><Table rows={c.T_susc_by_source.filter((r: any) => r["Unnamed: 0"] !== "V4").map((r: any) =>   // V4 is the study's internal name of PIBE (same row twice)
 ({ ...r, "Unnamed: 0": MODEL_NAMES[r["Unnamed: 0"]] ?? r["Unnamed: 0"] }))} /></Card>
        <Card title="Rainfall thresholds and nowcasts on the 2013 to 2025 holdout"><Table rows={withIntervals(thr, ["TSS", "AUC", "POD5"])} cols={["method", "TSS", "POD", "POFD", "alert_rate", "AUC", "POD5"]} labels={INTERVAL} /></Card>
        {ev && <Card title="All cell-days against cell-days within rainfall events"><Table rows={ev.rows.map((r: string[]) => Object.fromEntries(ev.header.map((h: string, i: number) => [h, r[i]])))} /><p className="mt-2 max-w-[90ch] text-xs leading-relaxed text-muted">{ev.footnote}</p></Card>}
      </div>
    </Read>
  );
}
