"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import MapView from "@/components/MapView";
import DatePick from "@/components/DatePick";
import Workspace from "@/components/Workspace";
import { Disclaimer, Drawer, Empty, KV, Section, Status, Table, Tip, YesNo } from "@/components/ui";
import { fmt, get, post, SERIES } from "@/lib/api";
import { readQuery, writeQuery } from "@/lib/url";

// published curves in greys (dashed), the three calibrated curves in colour
const STYLE = (n: string): { stroke: string; width: number; dash?: string } =>
  n.startsWith("Freq") ? { stroke: SERIES.accent, width: 2 } : n.startsWith("MaC") ? { stroke: SERIES.teal, width: 2 } : n.startsWith("SACT") ? { stroke: SERIES.umber, width: 2 } : { stroke: SERIES.grey, width: 1, dash: "4 3" };
const AX = { fontSize: 10, fill: "#5a6675", fontFamily: "var(--font-mono)" };

export default function Thresholds() {
  const [pt, setPt] = useState<[number, number]>([30.45, 79.1]);
  const [date, setDate] = useState("2013-06-17");
  const [ev, setEv] = useState<any>(null);
  const [rain, setRain] = useState<any>(null);
  const [curves, setCurves] = useState<any>(null);
  const [cmp, setCmp] = useState<any>(null);
  const [params, setParams] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [init, setInit] = useState(false);
  const [what, setWhat] = useState({ E: 150, D: 3, A30: 100, MAP: 2000, S: 0.5 });
  const [whatR, setWhatR] = useState<any>(null);

  useEffect(() => {
    const u = readQuery(); if (u.lat && u.lon) setPt([+u.lat, +u.lon]); if (u.date) setDate(u.date); setInit(true);
    get("/api/comparison").then(setCmp).catch(() => null); get("/api/model-metadata/sact").then(setParams).catch(() => null);
  }, []);
  useEffect(() => {
    if (!init) return;
    setBusy(true); setErr(null); writeQuery({ lat: pt[0].toFixed(3), lon: pt[1].toFixed(3), date });
    Promise.all([get("/api/threshold/evaluate", { lat: pt[0], lon: pt[1], date }), get("/api/rainfall", { lat: pt[0], lon: pt[1], date, days: 90 })])
      .then(([e, r]) => { setEv(e); setRain(r); if (e.available) get("/api/threshold/curves", { A30: e.inputs.A30, MAP: e.inputs.MAP, S: e.inputs.S }).then(setCurves); })
      .catch((e) => { setErr(e.message); setEv(null); setRain(null); }).finally(() => setBusy(false));
  }, [pt[0], pt[1], date, init]);

  const names = curves ? Object.keys(curves.curves).filter((k) => k !== "D") : [];
  const curveRows = useMemo(() => curves ? curves.curves.D.map((d: number, i: number) => Object.fromEntries([["D", d], ...names.map((k) => [k, curves.curves[k][i]])])) : [], [curves]);
  const rainRows = rain?.available ? rain.series.date.map((d: string, i: number) => ({ date: d.slice(5), rain: rain.series.rain[i], E: rain.series.E[i] })) : [];
  const sact = ev?.available ? ev.results["SACT (event-conditional)"] : null;

  return (
    <Workspace
      title="Rainfall thresholds"
      toolbar={<><DatePick value={date} onChange={setDate} /><span className="self-center text-xs text-faint">Click the map to choose a rainfall cell</span></>}
      map={<MapView marker={pt} cell={ev?.available ? [ev.cell_lat, ev.cell_lon] : null} onClick={(a, b) => setPt([a, b])} busy={busy} />}
      below={<div className="grid gap-px border-t border-line bg-line xl:grid-cols-2">
        <div className="bg-white p-4">
          <h2 className="text-sm font-semibold">Rainfall in the 90 days before</h2>
          <p className="mb-2 text-xs text-muted">Bars: daily rainfall. Line: event rainfall E, which resets after two dry days.</p>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={rainRows} margin={{ left: -8, right: -8, top: 4 }}><CartesianGrid stroke="#eef1f4" vertical={false} />
              <XAxis dataKey="date" tick={AX} interval={14} tickLine={false} axisLine={{ stroke: "#dde3ea" }} />
              <YAxis yAxisId="r" tick={AX} tickLine={false} axisLine={false} width={44} />
              <YAxis yAxisId="e" orientation="right" tick={AX} tickLine={false} axisLine={false} width={48} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, border: "1px solid #dde3ea" }} formatter={(v: any, n: any) => [`${fmt(v, 1)} mm`, n]} />
              <Bar yAxisId="r" dataKey="rain" fill={SERIES.light} name="Daily rainfall" isAnimationActive={false} />
              <Line yAxisId="e" dataKey="E" stroke={SERIES.accent} strokeWidth={1.5} dot={false} name="Event rainfall E" isAnimationActive={false} /></ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white p-4">
          <h2 className="text-sm font-semibold">Event rainfall against duration</h2>
          <p className="mb-2 text-xs text-muted">Logarithmic axes. Dashed grey: published thresholds. The dot is the selected cell-day{ev?.available && ev.inputs.D === 0 ? " (none: no event is ongoing)" : ""}.</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={curveRows} margin={{ left: -4, right: 8, top: 4 }}><CartesianGrid stroke="#eef1f4" />
              <XAxis dataKey="D" type="number" scale="log" domain={[1, 60]} ticks={[1, 2, 5, 10, 20, 60]} tick={AX} tickLine={false} axisLine={{ stroke: "#dde3ea" }} />
              <YAxis type="number" scale="log" domain={[1, 20000]} allowDataOverflow ticks={[1, 10, 100, 1000, 10000]} tick={AX} tickLine={false} axisLine={false} width={48} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #dde3ea" }} formatter={(v: any) => `${fmt(v, 0)} mm`} labelFormatter={(d) => `Duration ${d} d`} />
              {names.map((n) => { const s = STYLE(n); return <Line key={n} dataKey={n} dot={false} stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} isAnimationActive={false} />; })}
              {ev?.available && ev.inputs.D > 0 && <ReferenceDot x={Math.min(ev.inputs.D, 60)} y={Math.max(ev.inputs.E, 1)} r={5} fill={SERIES.ink} stroke="#fff" strokeWidth={1.5} />}
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted">
            {[["Frequentist E-D", SERIES.accent], ["MaCumBA-type", SERIES.teal], ["SACT, for this cell", SERIES.umber], ["Published (5)", SERIES.grey]].map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: c }} />{l}</span>)}
          </div>
        </div>
      </div>}
      panel={<>
        <Status loading={busy && !ev} error={err} what="Reconstructing the rainfall event" />
        {ev && !ev.available && <Empty>{ev.message}</Empty>}
        {ev?.available && (<>
          <Section>
            <div className="label">{ev.state} · {ev.date} · cell {ev.cell}</div>
            <p className="mt-1 text-[15px] font-medium leading-snug">{ev.in_event ? <>Day <span className="num">{ev.inputs.D}</span> of a rainfall event with <span className="num">{fmt(ev.inputs.E, 0)} mm</span> so far</> : "No rainfall event is ongoing"}</p>
            <div className="mt-2.5"><KV rows={[["Daily rainfall", `${fmt(ev.inputs.R0, 1)} mm`], [<Tip term="A30">Antecedent A30</Tip>, `${fmt(ev.inputs.A30, 1)} mm`], [<Tip term="MAP">MAP</Tip>, `${fmt(ev.inputs.MAP, 0)} mm`], [<Tip term="S">Susceptibility S</Tip>, fmt(ev.inputs.S, 3)]]} /></div>
            {ev.note && <p className="mt-2 rounded-md bg-wash px-2.5 py-1.5 text-xs">{ev.note}</p>}
          </Section>
          <Section title="Historical threshold exceedance">
            <table className="w-full text-xs"><thead><tr className="text-left text-muted"><th className="pb-1 font-medium">Threshold</th><th className="pb-1 text-right font-medium">Critical E</th><th className="pb-1 text-right font-medium">Margin</th><th className="pb-1 text-right font-medium" /></tr></thead>
              <tbody>{Object.entries(ev.results).map(([k, v]: any) => <tr key={k}><td className="py-0.5">{k.replace(" (event-conditional)", "").replace(" (T5)", "")}</td><td className="num text-right">{v.threshold_E_mm != null ? fmt(v.threshold_E_mm, 0) : ""}</td>
                <td className="num text-right">{v.margin_mm != null ? (v.margin_mm > 0 ? "+" : "") + fmt(v.margin_mm, 0) : ""}</td><td className="text-right"><YesNo v={v.exceeded} yes="Exceeded" no="Below" /></td></tr>)}</tbody></table>
            <p className="mt-2 text-xs leading-relaxed text-muted">Values in mm. SACT probability given an ongoing event <span className="num">{fmt(sact.probability_given_event, 5)}</span> against an operating point of <span className="num">{fmt(sact.p_star, 5)}</span>. Exceedance marks conditions associated with past landslides; it does not mean a landslide will occur.</p>
          </Section>
        </>)}
        {params && (
          <Drawer label="The SACT threshold">
            <p className="num rounded-md bg-paper px-2.5 py-2 text-xs leading-relaxed">E*/E₀ = α (D/D₀)^β (1 + A₃₀/A₀)^γ (MAP/M₀)^δ exp(εS)</p>
            <p className="my-2 text-xs leading-relaxed text-muted">E₀ = {params.E0_mm} mm, D₀ = {params.D0_days} day, A₀ = {params.A0_mm} mm, M₀ = {params.M0_mm} mm; ln α = {fmt(params.ln_alpha, 3)}.</p>
            <Table rows={[["β (duration)", "beta_D"], ["γ (antecedent rain)", "gamma_A"], ["δ (MAP)", "delta_MAP"], ["ε (susceptibility)", "eps_S"]].map(([l, k]) => ({ Exponent: l, Value: params[k], "95 % interval": `${fmt(params.exponent_ci[k][0], 2)} to ${fmt(params.exponent_ci[k][1], 2)}` }))} />
            <p className="mt-2 text-xs leading-relaxed text-muted">SACT applies only within an ongoing rainfall event. The susceptibility coefficient's interval spans zero, so ε has no stable physical interpretation.</p>
          </Drawer>
        )}
        <Drawer label="Try your own values">
          <div className="grid grid-cols-5 gap-1.5">{(["E", "D", "A30", "MAP", "S"] as const).map((k) => <label key={k} className="flex flex-col gap-1"><span className="label"><Tip term={k} /></span><input className="field num w-full px-1.5" type="number" value={what[k]} step={k === "S" ? 0.05 : 1} onChange={(e) => setWhat({ ...what, [k]: +e.target.value })} /></label>)}</div>
          <button className="btn mt-2.5" onClick={() => post("/api/threshold/evaluate", what).then(setWhatR).catch((e) => setWhatR({ error: e.message }))}>Evaluate</button>
          {whatR?.error && <p className="mt-2 text-xs text-[#7a2e1c]">{whatR.error}</p>}
          {whatR?.results && <div className="mt-2"><KV rows={Object.entries(whatR.results).map(([k, v]: any) => [k.replace(" (event-conditional)", ""), <YesNo key={k} v={v.exceeded} yes="Exceeded" no="Below" />])} /></div>}
        </Drawer>
        {cmp?.event_only && (
          <Drawer label="How much skill survives within rainfall events">
            <Table rows={cmp.event_only.rows.map((r: string[]) => Object.fromEntries(cmp.event_only.header.map((h: string, i: number) => [h, r[i]])))} />
            <p className="mt-2 text-xs leading-relaxed text-muted">Test period 2013-2025. Much of the thresholds' skill on all days comes from separating rainfall events from dry days; within events they discriminate weakly.</p>
          </Drawer>
        )}
        <Section><Disclaimer /></Section>
      </>}
    />
  );
}
