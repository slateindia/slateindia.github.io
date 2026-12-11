"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import MapView, { Ramp } from "@/components/MapView";
import DatePick from "@/components/DatePick";
import Workspace from "@/components/Workspace";
import { Disclaimer, Drawer, Empty, Field, KV, Section, Seg, Status } from "@/components/ui";
import { ALERT_COLOR, fmt, get, SCORE_STOPS } from "@/lib/api";
import { readQuery, writeQuery } from "@/lib/url";

const MODELS: [string, string][] = [["pi_gbm", "PI-GBM"], ["catboost", "CatBoost"], ["xgboost", "XGBoost"], ["lightgbm", "LightGBM"], ["rf", "Random forest"], ["lr", "Logistic regression"]];

export default function Nowcast() {
  const [date, setDate] = useState("2018-08-16");
  const [model, setModel] = useState("pi_gbm");
  const [mode, setMode] = useState<"budget" | "operating">("budget");
  const [d, setD] = useState<any>(null);
  const [meta, setMeta] = useState<any>(null);
  const [sel, setSel] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [init, setInit] = useState(false);
  useEffect(() => { const u = readQuery(); if (u.date) setDate(u.date); if (u.model) setModel(u.model); if (u.mode === "operating") setMode("operating"); setInit(true); }, []);
  useEffect(() => {
    if (!init) return;
    setBusy(true); setErr(null); writeQuery({ date, model, mode });
    get("/api/nowcast/map", { date, model, mode }).then(setD).catch((e) => { setErr(e.message); setD(null); }).finally(() => setBusy(false));
    get(`/api/model-metadata/${model}`).then(setMeta).catch(() => setMeta(null));
  }, [date, model, mode, init]);
  const color = ["case", ["==", ["get", "alert"], true], ALERT_COLOR, ["interpolate", ["linear"], ["get", "score"], ...SCORE_STOPS.flat()]];

  return (
    <Workspace
      title="ML nowcast"
      toolbar={<>
        <DatePick value={date} onChange={(v) => { setDate(v); setSel(null); }} />
        <Field label="Model"><select className="field" value={model} onChange={(e) => setModel(e.target.value)}>{MODELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Alert rule"><Seg value={mode} onChange={setMode} options={[["budget", "5 % budget"], ["operating", "Operating cut"]]} label="Alert rule" /></Field>
      </>}
      map={<MapView geo={d?.geojson ? { data: d.geojson, color, opacity: 0.85 } : null} selected={sel?._id} busy={busy}
        onClick={(a, b, p, id) => p && setSel({ ...p, _lat: a, _lon: b, _id: id })}
        legend={<><Ramp title={`${d?.model ?? "Model"} score`} stops={SCORE_STOPS.map((s) => s[1])} labels={["0", "0.2", "0.5+"]} />
          <div className="mt-2 flex items-center gap-2 text-xs"><span className="inline-block h-3 w-4 rounded-sm" style={{ background: ALERT_COLOR }} />At or above the alert cut</div></>} />}
      panel={<>
        <Status loading={busy && !d} error={err} what="Scoring every rainfall cell" />
        {d?.installed && (<>
          <Section>
            <div className="label">{d.model} · {d.date}</div>
            <div className="mt-1 flex items-baseline gap-2"><span className="num text-2xl font-semibold tracking-tight">{d.n_alerted.toLocaleString("en-US")}</span><span className="text-sm text-muted">of {d.n_cells.toLocaleString("en-US")} cells at or above the cut ({fmt(100 * d.alerted_share, 1)} %)</span></div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{mode === "budget"
              ? "The 5 % budget cut is the 95th percentile of calibration-period scores. It places about 5 % of monitored calibration cell-days on alert; it is a ranking rule, not a 5 % probability."
              : "The operating cut maximises the true skill statistic on calibration-period predictions."}</p>
            {d.note && <p className="mt-2 rounded-md bg-wash px-2.5 py-1.5 text-xs">{d.note}</p>}
          </Section>
          <Section title="Score distribution today">
            <KV rows={[["Alert cut", fmt(d.cut, 4)], ["Median", fmt(d.score_stats.median, 4)], ["95th percentile", fmt(d.score_stats.p95, 4)], ["Maximum", fmt(d.score_stats.max, 4)]]} />
          </Section>
        </>)}
        {sel ? (
          <Section title="Selected cell" aside={sel.state}>
            <KV rows={[["Model score", fmt(sel.score, 4)], ["At or above cut", sel.alert ? "Yes" : "No"], ["Daily rainfall", `${fmt(sel.R0, 1)} mm`]]} />
            <Link className="link mt-2 inline-block text-xs" href={`/analyze/?lat=${sel._lat.toFixed(3)}&lon=${sel._lon.toFixed(3)}&date=${date}&model=${model}`}>Why does this cell have this result?</Link>
          </Section>
        ) : d && <Empty>Click a cell for its score and a full explanation.</Empty>}
        {meta && (
          <Drawer label="How this result was generated">
            <KV rows={[["Model", meta.model_name], ["Members", meta.members.join(", ")], ["Training", meta.training_period], ["Susceptibility input", "frozen pre-2013 PIBE"],
              ["Predictors", String(meta.predictors.length)], ["Matches the study's scores", `within ${meta.reproduction_check.max_abs_diff_vs_paper_test_scores.toExponential(0)}`]]} />
            <p className="mt-2 text-xs leading-relaxed text-muted">Evaluation: {meta.evaluation_period}. Point estimates among the boosting models are similar, and their differences fall within the reported uncertainty.</p>
            <p className="mt-2 break-words font-mono text-2xs leading-relaxed text-muted">{meta.predictors.join(" · ")}</p>
          </Drawer>
        )}
        <Section><Disclaimer /></Section>
      </>}
    />
  );
}
