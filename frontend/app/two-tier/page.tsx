"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import MapView, { Legend } from "@/components/MapView";
import DatePick from "@/components/DatePick";
import Workspace from "@/components/Workspace";
import { Disclaimer, Empty, Field, KV, Section, Status, YesNo } from "@/components/ui";
import { CAT_COLORS, fmt, get } from "@/lib/api";
import { readQuery, writeQuery } from "@/lib/url";

const TIER1: [string, string][] = [["frequentist_ed", "Frequentist E-D"], ["macumba", "MaCumBA-type"], ["sact", "SACT"]];
const MODELS: [string, string][] = [["pi_gbm", "PI-GBM"], ["catboost", "CatBoost"], ["xgboost", "XGBoost"], ["lightgbm", "LightGBM"], ["rf", "Random forest"], ["lr", "Logistic regression"]];
const SHORT: Record<number, string> = { 1: "No threshold exceedance", 2: "Threshold only", 3: "Threshold and nowcast", 4: "Threshold, nowcast and high susceptibility" };

export default function TwoTier() {
  const [date, setDate] = useState("2023-07-10");
  const [tier1, setTier1] = useState("frequentist_ed");
  const [model, setModel] = useState("pi_gbm");
  const [d, setD] = useState<any>(null);
  const [sel, setSel] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [init, setInit] = useState(false);
  useEffect(() => { const u = readQuery(); if (u.date) setDate(u.date); if (u.tier1) setTier1(u.tier1); if (u.model) setModel(u.model); setInit(true); }, []);
  useEffect(() => {
    if (!init) return;
    setBusy(true); setErr(null); writeQuery({ date, tier1, model });
    get("/api/twotier/map", { date, tier1, model }).then(setD).catch((e) => { setErr(e.message); setD(null); }).finally(() => setBusy(false));
  }, [date, tier1, model, init]);
  const color = ["match", ["get", "category"], 1, CAT_COLORS[1], 2, CAT_COLORS[2], 3, CAT_COLORS[3], 4, CAT_COLORS[4], "#fff"];
  const total = d ? Object.values<number>(d.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <Workspace
      title="Two-tier map"
      toolbar={<>
        <DatePick value={date} onChange={(v) => { setDate(v); setSel(null); }} />
        <Field label="Tier 1 threshold"><select className="field" value={tier1} onChange={(e) => setTier1(e.target.value)}>{TIER1.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Tier 2 nowcast"><select className="field" value={model} onChange={(e) => setModel(e.target.value)}>{MODELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      </>}
      map={<MapView geo={d?.geojson ? { data: d.geojson, color, opacity: 0.88 } : null} selected={sel?._id} busy={busy}
        onClick={(a, b, p, id) => p && setSel({ ...p, _lat: a, _lon: b, _id: id })}
        legend={<Legend title="Research priority" items={[1, 2, 3, 4].map((k) => [CAT_COLORS[k], SHORT[k]])} note="Neutral colours: higher or lower model-based priority, not danger or safety" />} />}
      panel={<>
        <Section><Disclaimer strong />
          <p className="mt-2.5 text-xs leading-relaxed text-muted">Tier 1 marks rainfall conditions associated with past landslides. Tier 2 adds spatial discrimination from the machine-learning nowcast. This configuration has not been prospectively validated as a warning system.</p>
        </Section>
        <Status loading={busy && !d} error={err} what="Evaluating thresholds and nowcast for every cell" />
        {d && (
          <Section title="Cells by category" aside={d.date}>
            <div className="mb-2 flex h-2.5 overflow-hidden rounded-sm">{[1, 2, 3, 4].map((k) => <div key={k} style={{ width: `${(100 * d.counts[k]) / total}%`, background: CAT_COLORS[k] }} />)}</div>
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="flex items-baseline justify-between gap-3 py-1 text-sm"><span className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CAT_COLORS[k], boxShadow: "inset 0 0 0 1px rgba(22,32,43,.15)" }} />{SHORT[k]}</span>
                <span className="num shrink-0 text-[13px]">{d.counts[k].toLocaleString("en-US")} <span className="text-faint">{fmt((100 * d.counts[k]) / total, 0)} %</span></span></div>
            ))}
            {d.note && <p className="mt-2 rounded-md bg-wash px-2.5 py-1.5 text-xs">{d.note}</p>}
          </Section>
        )}
        {sel ? (
          <Section title="Selected cell" aside={sel.state}>
            <p className="mb-2 text-sm font-medium">{SHORT[sel.category]}</p>
            <KV rows={[["Tier 1 threshold exceeded", <YesNo key="1" v={sel.tier1} />], ["Tier 2 nowcast above cut", <YesNo key="2" v={sel.tier2} />], ["High or Very high susceptibility", <YesNo key="3" v={sel.high_susceptibility} />],
              ["Nowcast score", fmt(sel.ml_score, 4)], ["Daily rainfall", `${fmt(sel.R0, 1)} mm`], ["Event rainfall, duration", `${fmt(sel.E, 0)} mm, ${fmt(sel.D, 0)} d`]]} />
            <Link className="link mt-2 inline-block text-xs" href={`/analyze/?lat=${sel._lat.toFixed(3)}&lon=${sel._lon.toFixed(3)}&date=${date}&tier1=${tier1}&model=${model}`}>Why does this cell have this result?</Link>
          </Section>
        ) : d && <Empty>Click a cell to see which conditions it meets.</Empty>}
        {d && <Section title="How categories are assigned"><KV rows={[["Tier 1", d.tier1_method], ["Tier 2", `${d.tier2_model} at or above its operating cut`], ["Susceptibility", "PIBE High or Very high in the cell"]]} /></Section>}
      </>}
    />
  );
}
