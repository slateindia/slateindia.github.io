"use client";
import { useEffect, useState } from "react";
import MapView from "@/components/MapView";
import DatePick from "@/components/DatePick";
import WhyPanel from "@/components/WhyPanel";
import Workspace from "@/components/Workspace";
import { Disclaimer, Drawer, Empty, Field, KV, Section, Status, Tip, YesNo } from "@/components/ui";
import { fmt, get } from "@/lib/api";
import { readQuery, writeQuery } from "@/lib/url";

const TIER1: [string, string][] = [["frequentist_ed", "Frequentist E-D"], ["macumba", "MaCumBA-type"], ["sact", "SACT"]];
const MODELS: [string, string][] = [["pi_gbm", "PI-GBM"], ["catboost", "CatBoost"], ["xgboost", "XGBoost"], ["lightgbm", "LightGBM"], ["rf", "Random forest"], ["lr", "Logistic regression"]];

export default function Analyze() {
  const [q, setQ] = useState({ lat: "31.10", lon: "77.20", date: "2023-07-10", model: "pi_gbm", tier1: "frequentist_ed" });
  const [r, setR] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = (next = q) => {
    setQ(next); setBusy(true); setErr(null); writeQuery(next);
    get("/api/analyze", next).then(setR).catch((e) => { setErr(e.message); setR(null); }).finally(() => setBusy(false));
  };
  useEffect(() => { run({ ...q, ...readQuery() }); }, []);   // a deep link (/analyze/?lat=..&lon=..&date=..) or the default example
  const set = (k: string, v: string) => setQ({ ...q, [k]: v });

  return (
    <Workspace
      title="Analyze a location"
      toolbar={<>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(); }}>
          <Field label="Latitude"><input className="field num w-20" value={q.lat} onChange={(e) => set("lat", e.target.value)} inputMode="decimal" /></Field>
          <Field label="Longitude"><input className="field num w-20" value={q.lon} onChange={(e) => set("lon", e.target.value)} inputMode="decimal" /></Field>
          <button className="btn" disabled={busy}>Analyze</button>
        </form>
        <DatePick value={q.date} onChange={(d) => run({ ...q, date: d })} />
        <span className="hidden self-center text-xs text-faint xl:inline">or click the map</span>
      </>}
      map={<MapView marker={[+q.lat, +q.lon]} cell={r?.available ? r.location.rainfall_cell_centre : null} busy={busy} onClick={(a, b) => run({ ...q, lat: a.toFixed(3), lon: b.toFixed(3) })} />}
      panel={<>
        <Status loading={busy} error={err} what="Reconstructing the rainfall event and scoring the models" />
        {r && !r.available && <Empty>{r.message}</Empty>}
        {r?.available && (<>
          <Section>
            <div className="label">{r.location.state || "India"} · {r.date}</div>
            <p className="mt-1 text-[15px] font-medium leading-snug">{r.two_tier.label}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              {[["Rain threshold", r.two_tier.tier1], ["Nowcast above cut", r.two_tier.tier2], ["High susceptibility", r.two_tier.high_susceptibility]].map(([l, v]: any) => (
                <div key={l} className={`rounded-md px-2 py-1.5 ${v ? "bg-accent text-white" : "bg-paper text-muted"}`}><div className="text-2xs opacity-80">{l}</div><div className="font-medium">{v ? "Yes" : "No"}</div></div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Field label="Rainfall threshold"><select className="field w-full" value={q.tier1} onChange={(e) => run({ ...q, tier1: e.target.value })}>{TIER1.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <Field label="Nowcast model"><select className="field w-full" value={q.model} onChange={(e) => run({ ...q, model: e.target.value })}>{MODELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            </div>
            <p className="mt-2 text-xs text-muted">Rainfall is read from the 0.25° cell outlined on the map; susceptibility from the 0.05° cell at the point.</p>
            <div className="mt-3"><Disclaimer /></div>
          </Section>
          <WhyPanel why={r.why} />
          <Drawer label="Rainfall inputs">
            <KV rows={[["Daily rainfall", `${fmt(r.rainfall.R0, 1)} mm`], ["Previous day", `${fmt(r.rainfall.R1, 1)} mm`], [<Tip term="E">Event rainfall E</Tip>, `${fmt(r.rainfall.E, 1)} mm`],
              [<Tip term="D">Event duration D</Tip>, `${fmt(r.rainfall.D, 0)} d`], [<Tip term="A30">Antecedent A30</Tip>, `${fmt(r.rainfall.A30, 1)} mm`], [<Tip term="MAP">MAP</Tip>, `${fmt(r.rainfall.MAP, 0)} mm`], [<Tip term="S">S</Tip>, fmt(r.rainfall.S, 3)],
              ["Rainfall cell", `#${r.location.rainfall_cell} (${r.location.rainfall_cell_centre.join(", ")})`]]} />
          </Drawer>
          <Drawer label="All thresholds">
            <KV rows={Object.entries(r.thresholds).map(([k, v]: any) => [k, <YesNo key={k} v={v.exceeded} yes="Exceeded" no="Not exceeded" />])} />
          </Drawer>
          <Drawer label="Nowcast detail">
            <KV rows={[[`${r.nowcast.model} score`, fmt(r.nowcast.score, 4)], ["Above operating cut", <YesNo key="a" v={r.nowcast.above_operating_cut} />],
              [<Tip term="POD5">Above 5 % budget cut</Tip>, <YesNo key="b" v={r.nowcast.above_5pct_budget_cut} />], ["Training period", r.model_information.training_period],
              ["Evaluation", "2013-2025"], ["Resolution", "0.25°, daily"]]} />
            <p className="mt-2 text-xs text-muted">{r.model_information.evaluation_period}.</p>
          </Drawer>
          <Drawer label="Limitations">
            <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted">{r.limitations.filter(Boolean).map((t: string) => <li key={t}>{t}</li>)}</ul>
          </Drawer>
        </>)}
      </>}
    />
  );
}
