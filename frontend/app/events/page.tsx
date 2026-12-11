"use client";
import { useEffect, useMemo, useState } from "react";
import { Pause, Play } from "@phosphor-icons/react";
import MapView, { Legend, Ramp } from "@/components/MapView";
import Workspace from "@/components/Workspace";
import Link from "next/link";
import { Disclaimer, Field, Section, Seg, Status } from "@/components/ui";
import { ALERT_COLOR, CAT_COLORS, fmt, get, RAIN_STOPS, SCORE_STOPS } from "@/lib/api";

const VARS: Record<string, { label: string; color: any; legend: JSX.Element }> = {
  rain: { label: "Daily rainfall", color: ["interpolate", ["linear"], ["get", "v"], ...RAIN_STOPS.flat()], legend: <Ramp title="Daily rainfall (mm)" stops={RAIN_STOPS.map((s) => s[1])} labels={["0", "25", "75", "150+"]} /> },
  pigbm: { label: "PI-GBM score", color: ["interpolate", ["linear"], ["get", "v"], ...SCORE_STOPS.flat()], legend: <Ramp title="PI-GBM score" stops={SCORE_STOPS.map((s) => s[1])} labels={["0", "0.2", "0.5+"]} /> },
  sact: { label: "SACT probability", color: ["interpolate", ["linear"], ["get", "v"], 0, "#eef2f6", 0.002, "#8fabc6", 0.008, "#173f6b"], legend: <Ramp title="SACT probability given an event" stops={["#eef2f6", "#8fabc6", "#173f6b"]} labels={["0", "0.002", "0.008+"]} /> },
  freq: { label: "Frequentist E-D", color: ["match", ["get", "v"], 1, ALERT_COLOR, CAT_COLORS[1]], legend: <Legend title="Frequentist E-D threshold" items={[[ALERT_COLOR, "Exceeded"], [CAT_COLORS[1], "Not exceeded"]]} /> },
};

// 95 % block-bootstrap intervals of the AUC at the 5 % budget (study table T_robust_hindcast)
const CI: Record<string, Record<string, [number, number]>> = {
  kerala_2018: { "Frequentist E-D": [0.475, 0.767], SACT: [0.162, 0.438], "PI-GBM": [0.430, 0.719] },
  himachal_2023: { "Frequentist E-D": [0.740, 0.960], SACT: [0.327, 0.667], "PI-GBM": [0.863, 0.983] },
};

export default function Events() {
  const [list, setList] = useState<any[]>([]);
  const [id, setId] = useState("kerala_2018");
  const [ev, setEv] = useState<any>(null);
  const [day, setDay] = useState(0);
  const [v, setV] = useState("rain");
  const [play, setPlay] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/events").then(setList).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    setEv(null); setPlay(false);
    get(`/api/events/${id}`).then((e) => { setEv(e); const first = Object.values<any>(e.daily)[0]; setDay(Math.max(0, first.date.indexOf(e.wettest_days[0]))); }).catch((e) => setErr(e.message));
  }, [id]);
  const dates: string[] = ev ? Object.values<any>(ev.daily)[0].date : [];
  useEffect(() => {
    if (!play || !dates.length) return;
    const t = setInterval(() => setDay((d) => (d + 1) % dates.length), 600);
    return () => clearInterval(t);
  }, [play, dates.length]);
  const geo = useMemo(() => {
    if (!ev) return null;
    return {
      type: "FeatureCollection",
      features: Object.entries<any>(ev.daily).map(([c, s]) => {
        const [la, lo] = ev.cell_coords[c];
        return { type: "Feature", properties: { v: s[v][day] }, geometry: { type: "Polygon", coordinates: [[[lo - .125, la - .125], [lo + .125, la - .125], [lo + .125, la + .125], [lo - .125, la + .125], [lo - .125, la - .125]]] } };
      }),
    };
  }, [ev, day, v]);
  const fitB = useMemo<[[number, number], [number, number]] | null>(() => {
    if (!ev) return null;
    const c = Object.values<number[]>(ev.cell_coords);
    return [[Math.min(...c.map((x) => x[1])) - 0.3, Math.min(...c.map((x) => x[0])) - 0.3], [Math.max(...c.map((x) => x[1])) + 0.3, Math.max(...c.map((x) => x[0])) + 0.3]];
  }, [ev]);
  const budget = ev?.metrics.filter((m: any) => m.method.includes("budget")) ?? [];

  return (
    <Workspace
      title="Historical events"
      toolbar={<>
        <Field label="Event"><Seg value={id} onChange={setId} options={list.map((e) => [e.id, e.name] as [string, string])} label="Event" /></Field>
        <Field label="Layer"><select className="field" value={v} onChange={(e) => setV(e.target.value)}>{Object.entries(VARS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</select></Field>
        <Field label={<>Day <span className="num text-ink">{dates[day] ?? ""}</span></>}>
          <div className="flex items-center gap-2">
            <button className="btn-quiet w-8 px-0" onClick={() => setPlay(!play)} aria-label={play ? "Pause" : "Play"}>{play ? <Pause size={14} weight="fill" /> : <Play size={14} weight="fill" />}</button>
            <input type="range" min={0} max={Math.max(0, dates.length - 1)} value={day} onChange={(e) => { setPlay(false); setDay(+e.target.value); }} className="h-8 w-44 accent-[#173f6b] md:w-64" aria-label="Day of the season" />
          </div>
        </Field>
      </>}
      map={<MapView geo={geo ? { data: geo, color: VARS[v].color, opacity: 0.88, outline: true } : null} points={ev?.landslides} fit={fitB} busy={!ev && !err}
        legend={<>{VARS[v].legend}<div className="mt-2 flex items-center gap-2 text-xs"><span className="inline-block h-1.5 w-1.5 rounded-full bg-ink" />Mapped landslide</div></>} />}
      panel={<>
        <Status loading={!ev && !err} error={err} what="Loading the event hindcast" />
        {ev && (<>
          <Section>
            <div className="label">{ev.period[0]} to {ev.period[1]}</div>
            <div className="mt-1 text-xl font-semibold tracking-tight">{ev.name}</div>
            <p className="mt-2 text-sm leading-relaxed text-muted"><span className="num text-ink">{ev.n_landslides.toLocaleString("en-US")}</span> mapped landslides in <span className="num text-ink">{ev.n_landslide_cells}</span> of <span className="num text-ink">{ev.n_cells}</span> rainfall cells.</p>
            <div className="mt-3"><div className="label mb-1">Three wettest days</div>
              <div className="flex flex-wrap gap-1.5">{ev.wettest_days.map((w: string) => <button key={w} className={`btn-quiet num h-7 text-xs ${dates[day] === w ? "border-accent text-accent" : ""}`} onClick={() => { setPlay(false); setDay(dates.indexOf(w)); }}>{w}</button>)}</div></div>
          </Section>
          <Section title="How well each method singled out affected cells" aside="5 % alert budget">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-muted"><th className="pb-1 font-medium">Method</th><th className="pb-1 text-right font-medium">AUC</th><th className="pb-1 text-right font-medium">95 % interval</th><th className="pb-1 text-right font-medium">Affected</th><th className="pb-1 text-right font-medium">Other</th></tr></thead>
              <tbody>{budget.map((m: any) => <tr key={m.method} className="border-t border-line"><td className="py-1">{m.method.replace(", 5 % budget", "")}</td><td className="num text-right">{fmt(m.AUC_alert_days, 2)}</td>
                <td className="num text-right text-muted">{(() => { const c = CI[id]?.[m.method.replace(", 5 % budget", "")]; return c ? `${fmt(c[0], 2)} to ${fmt(c[1], 2)}` : "–"; })()}</td>
                <td className="num text-right">{fmt(m.mean_alert_days_ls, 1)}</td><td className="num text-right">{fmt(m.mean_alert_days_nols, 1)}</td></tr>)}</tbody>
            </table>
            <p className="mt-2 text-xs leading-relaxed text-muted">Affected and Other: mean number of alert days in cells with and without mapped landslides. AUC measures how well the alert-day count separates the two; 0.5 is no separation and values below 0.5 mean the method alerted unaffected cells more often. The intervals come from resampling cells; with few affected cells (Himachal: {ev.n_landslide_cells}) they describe the ranking of those few cells only. SACT scores low here because, once its susceptibility input is trained only on landslides before 2013, conditioning on susceptibility adds no skill: see the <Link className="link" href="/leakage">leakage audit</Link>.</p>
          </Section>
          <Section>
            <p className="text-xs leading-relaxed text-muted">{ev.caveat} Inventory doi:{ev.inventory_doi}.</p>
            <div className="mt-2"><Disclaimer /></div>
          </Section>
        </>)}
      </>}
    />
  );
}
