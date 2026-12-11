"use client";
import { useEffect, useState } from "react";
import MapView from "@/components/MapView";
import DatePick from "@/components/DatePick";
import WhyPanel from "@/components/WhyPanel";
import Workspace from "@/components/Workspace";
import { Disclaimer, Drawer, Empty, Field, KV, Section, Status, Tip, YesNo } from "@/components/ui";
import { fmt, get } from "@/lib/api";
import { readQuery, writeQuery } from "@/lib/url";
import { LAT, LON, PLACES, nearPlace, validPoint } from "@/lib/places";

const TIER1: [string, string][] = [["frequentist_ed", "Frequentist E-D"], ["macumba", "MaCumBA-type"], ["sact", "SACT"]];
const MODELS: [string, string][] = [["pi_gbm", "PI-GBM"], ["catboost", "CatBoost"], ["xgboost", "XGBoost"], ["lightgbm", "LightGBM"], ["rf", "Random forest"], ["lr", "Logistic regression"]];

type Q = { lat: string; lon: string; date: string; model: string; tier1: string };
const DEFAULT: Q = { lat: "31.10", lon: "77.20", date: "2023-07-10", model: "pi_gbm", tier1: "frequentist_ed" };
const BAD_POINT = `Enter a latitude between ${LAT[0]} and ${LAT[1]} and a longitude between ${LON[0]} and ${LON[1]}, in decimal degrees (for example 30.73 and 79.07), or choose a place.`;

/** Query string to a valid query: unknown methods fall back to the defaults, and a point is used only if both coordinates are valid. */
const realDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
let linkNote: string | null = null;   // set when a shared link had to be corrected
function fromUrl(u: Record<string, string>): Q {
  const q = { ...DEFAULT };
  const bad: string[] = [];
  if (u.lat !== undefined && u.lon !== undefined && validPoint(u.lat, u.lon)) { q.lat = u.lat; q.lon = u.lon; }
  else if (u.lat !== undefined || u.lon !== undefined) bad.push("location");
  if (u.date && realDate(u.date)) q.date = u.date;
  else if (u.date) bad.push("date");
  if (MODELS.some(([v]) => v === u.model)) q.model = u.model;
  if (TIER1.some(([v]) => v === u.tier1)) q.tier1 = u.tier1;
  linkNote = bad.length ? `The link's ${bad.join(" and ")} could not be read, so the example ${bad.join(" and ")} is shown instead.` : null;
  return q;
}

export default function Analyze() {
  const [q, setQ] = useState<Q>(DEFAULT);
  const [done, setDone] = useState<Q | null>(null);   // the query whose result is shown; the marker follows it, not unsubmitted edits
  const [r, setR] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [place, setPlace] = useState("");
  const [reveal, setReveal] = useState(false);
  const [dateChosen, setDateChosen] = useState(false);   // false while the date is still the example's

  const run = (next: Q = q, push = true, reveal = push) => {
    setQ(next);
    if (!validPoint(next.lat, next.lon)) { setErr(BAD_POINT); return; }
    setBusy(true); setErr(null); writeQuery(next, push); setReveal(reveal);
    get("/api/analyze", next).then((x) => { setR(x); setDone(next); }).catch((e) => { setErr(e.message); setR(null); }).finally(() => setBusy(false));
  };
  // on narrow screens the map fills the first screen: once the new result is rendered, bring it into view
  useEffect(() => {
    if (!busy && reveal && window.innerWidth < 1024) document.getElementById("panel")?.scrollIntoView({ block: "start" });
    if (!busy) setReveal(false);
  }, [busy]);
  useEffect(() => {
    const first = fromUrl(readQuery());
    setDateChosen(first.date !== DEFAULT.date);
    run(first, false, false);   // a deep link (/analyze/?lat=..&lon=..&date=..) or the default example
    const back = () => { setPlace(""); run(fromUrl(readQuery()), false, false); };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const set = (k: keyof Q, v: string) => {
    if (/^\s*-?\d+,\d+\s*$/.test(v)) v = v.replace(",", ".");   // decimal comma, e.g. "31,10"
    const pair = v.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);   // a pasted "lat, lon" pair fills both fields
    setQ(pair && (k === "lat" || k === "lon") ? { ...q, lat: pair[1], lon: pair[2] } : { ...q, [k]: v });
  };
  const pick = (name: string) => {
    setPlace(name);
    const p = PLACES.find(([n]) => n === name);
    if (p) run({ ...q, lat: p[1].toFixed(2), lon: p[2].toFixed(2) });
  };
  const near = r?.available ? nearPlace(+r.location.lat, +r.location.lon) : null;

  return (
    <Workspace
      title="Analyze a location"
      toolbar={<>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(); }}>
          <Field label="Latitude"><input className="field num w-20" value={q.lat} onChange={(e) => set("lat", e.target.value)} inputMode="decimal" aria-label="Latitude, decimal degrees" aria-invalid={err === BAD_POINT} /></Field>
          <Field label="Longitude"><input className="field num w-20" value={q.lon} onChange={(e) => set("lon", e.target.value)} inputMode="decimal" aria-label="Longitude, decimal degrees" aria-invalid={err === BAD_POINT} /></Field>
          <button className="btn" disabled={busy}>Analyze</button>
        </form>
        <Field label="or a place">
          <select className="field w-40" value={place} onChange={(e) => pick(e.target.value)} aria-label="Choose a place">
            <option value="">Choose a place</option>
            {PLACES.map(([n]) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
        <DatePick value={q.date} onChange={(d) => { setDateChosen(true); run({ ...q, date: d }); }} onEvent={(k) => { setPlace(""); setDateChosen(true); run({ ...q, date: k.date, lat: k.lat.toFixed(2), lon: k.lon.toFixed(2) }); }} />
        <span className="hidden self-center text-xs text-faint xl:inline">or click the map</span>
      </>}
      map={<MapView marker={done ? [+done.lat, +done.lon] : null} cell={r?.available ? r.location.rainfall_cell_centre : null} busy={busy} onClick={(a, b) => { setPlace(""); run({ ...q, lat: a.toFixed(3), lon: b.toFixed(3) }); }} />}
      panel={<>
        <Status loading={busy} error={err} what="Reconstructing the rainfall event and scoring the models (usually a few seconds)" />
        {busy && <div className="space-y-2.5 px-4 pb-4" aria-hidden>{/* outline of the report while it is computed */}
          <div className="h-3 w-40 rounded bg-paper" /><div className="h-5 w-full rounded bg-paper" />
          <div className="grid grid-cols-3 gap-2"><div className="h-11 rounded-md bg-paper" /><div className="h-11 rounded-md bg-paper" /><div className="h-11 rounded-md bg-paper" /></div>
          <div className="h-24 rounded bg-paper" /></div>}
        {!busy && linkNote && <p className="mx-4 mt-3 rounded-md bg-paper px-3 py-2 text-xs text-muted">{linkNote}</p>}
        {!busy && r && !r.available && <Empty>No data at this point. SLATE covers mainland India: choose a point inside India (zoom in to place it), or choose a place from the list.</Empty>}
        {!busy && r?.available && (<>
          <Section>
            <div className="label">{near ? `Near ${near}` : r.location.state || "India"} · {r.date}</div>
            {!dateChosen && r.date === DEFAULT.date && <p className="mt-1 text-xs text-muted">This is the example's date. Choose another day in the date field.</p>}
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
            <p className="mt-2 text-xs leading-relaxed text-muted">What the boxes mean. <b className="font-medium text-ink">Rain threshold</b>: the rain of the current rainfall event is above the level that preceded past landslides. <b className="font-medium text-ink">Nowcast above cut</b>: the machine-learning model ranks this cell and day among those that most resembled past landslide days. <b className="font-medium text-ink">High susceptibility</b>: the most susceptible tenth of the 0.25° rainfall cell outlined on the map is High or Very high; the class at the point itself (0.05° cell) is given under &ldquo;Why this susceptibility&rdquo; and can be lower.</p>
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
