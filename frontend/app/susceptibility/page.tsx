"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import MapView, { Legend, Ramp } from "@/components/MapView";
import { SusceptibilityWhy } from "@/components/WhyPanel";
import Workspace from "@/components/Workspace";
import { Disclaimer, Drawer, Empty, Field, KV, Section, Seg, Status } from "@/components/ui";
import { fmt, get, suscPng, SUSC_COLORS } from "@/lib/api";

const PRED: Record<string, [string, number]> = {
  elev_mean: ["Mean elevation (m)", 0], relief: ["Relief (m)", 0], slope_mean: ["Mean slope (°)", 1], slope_max: ["Maximum slope (°)", 1], map_mm: ["Mean annual precipitation (mm)", 0],
  rl25_3d: ["25-year 3-day rainfall (mm)", 0], sand: ["Sand (%)", 1], clay: ["Clay (%)", 1], lc_tree: ["Tree cover", 3], lc_crop: ["Cropland", 3],
  lc_built: ["Built-up", 3], lc_bare: ["Bare ground", 3], dist_fault_km: ["Distance to active fault (km)", 1], eq_density: ["Earthquake density", 2],
  population: ["Population", 0], age_ma: ["Stratigraphic age (Ma)", 0],
};

export default function Susceptibility() {
  const [L, setL] = useState<any>(null);
  const [model, setModel] = useState("pibe");
  const [mode, setMode] = useState<"class" | "score">("class");
  const [opacity, setOpacity] = useState(0.85);
  const [cell, setCell] = useState<any>(null);
  const [why, setWhy] = useState<any>(null);
  const [pt, setPt] = useState<[number, number] | null>(null);
  const [shap, setShap] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/susceptibility/layers").then(setL).catch((e) => setErr(e.message)); get("/api/susceptibility/shap").then(setShap).catch(() => null); }, []);
  const layer = L?.layers.find((l: any) => l.id === model);
  const bounds: [number, number, number, number] | null = L ? [L.west, L.north - L.nrows * L.res, L.west + L.ncols * L.res, L.north] : null;
  const click = (lat: number, lon: number) => {
    setPt([lat, lon]); setBusy(true);
    Promise.all([get("/api/susceptibility/cell", { lat, lon }), get("/api/why/susceptibility", { lat, lon }).catch(() => null)])
      .then(([c, w]) => { setCell(c); setWhy(w); }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };

  return (
    <Workspace
      title="Susceptibility"
      toolbar={<>
        <Field label="Model"><select className="field" value={model} onChange={(e) => setModel(e.target.value)}>{L?.layers.map((l: any) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></Field>
        <Field label="Display"><Seg value={mode} onChange={setMode} options={[["class", "Classes"], ["score", "Percentile"]]} label="Display" /></Field>
        <Field label="Opacity"><input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(+e.target.value)} className="h-8 w-28 accent-[#173f6b]" /></Field>
      </>}
      map={<MapView image={bounds ? { url: suscPng(model, mode), bounds, opacity } : null} marker={pt} onClick={click} busy={busy}
        legend={mode === "class"
          ? <Legend title={model === "pibe" ? "PIBE class, share of land area" : "Class of this model's ranking"} items={(L?.classes ?? []).map((c: string, i: number) => [SUSC_COLORS[i], `${c} · ${L.class_area_share[i]} %`])} note="0.05° grid, about 5.5 km" />
          : <Ramp title="Percentile rank of score" stops={SUSC_COLORS} labels={["0", "0.5", "1"]} note="0.05° grid, about 5.5 km" />} />}
      panel={<>
        <Status error={err} />
        {!cell && <Empty>Click a cell to see its class, the features behind its score, and its values under every model.</Empty>}
        {cell && !cell.available && <Empty>{cell.message}</Empty>}
        {cell?.available && (<>
          <Section>
            <div className="label">{cell.state || "India"} · {fmt(cell.lat, 3)}, {fmt(cell.lon, 3)}</div>
            <div className="mt-1 flex items-baseline gap-2"><span className="text-xl font-semibold tracking-tight">{cell.pibe_class}</span><span className="text-sm text-muted">PIBE susceptibility</span></div>
            <div className="mt-2 h-1.5 rounded bg-paper"><div className="h-full rounded bg-accent" style={{ width: `${100 * cell.pibe_percentile}%` }} /></div>
            <div className="mt-1 text-xs text-muted">Ranked above <span className="num text-ink">{fmt(100 * cell.pibe_percentile, 1)} %</span> of grid cells</div>
            <div className="mt-3 space-y-0.5 text-xs text-muted">
              {cell.recorded_positive && <div>Contains a recorded landslide ({String(cell.record_source).replace("SRC_", "").replace("_", " ")}).</div>}
              {cell.flat_terrain && <div>Flat terrain: no 90 m slope steeper than 10°.</div>}
              {cell.lithology && <div>Lithology: {String(cell.lithology).replace(/_/g, " ")}.</div>}
            </div>
            <Link className="link mt-3 inline-block text-xs" href={`/analyze/?lat=${cell.lat}&lon=${cell.lon}`}>Analyze rainfall and nowcast here</Link>
          </Section>
          <Section title="Why this cell has this score"><SusceptibilityWhy w={why} /></Section>
          <Drawer label="Scores under every model">
            <table className="w-full text-xs"><thead><tr className="text-left text-muted"><th className="pb-1 font-medium">Model</th><th className="pb-1 text-right font-medium">Score</th><th className="pb-1 text-right font-medium">Percentile</th></tr></thead>
              <tbody>{Object.values(cell.scores).map((s: any) => <tr key={s.label}><td className="py-0.5">{s.label}</td><td className="num text-right">{fmt(s.score, 4)}</td><td className="num text-right">{fmt(s.percentile, 3)}</td></tr>)}</tbody></table>
          </Drawer>
          <Drawer label="Predictor values"><KV rows={Object.entries(cell.predictors).map(([k, v]) => [PRED[k]?.[0] ?? k, fmt(v as number, PRED[k]?.[1] ?? 1)])} /></Drawer>
        </>)}
        <Drawer label="Predictor importance, all of India">
          <p className="mb-2 text-xs leading-relaxed text-muted">Mean absolute SHAP value of the {shap?.model}. Model attribution, not physical causation.</p>
          <KV rows={(shap?.features ?? []).slice(0, 12).map((f: any) => [f.feature, fmt(f.mean_abs_shap, 3)])} />
        </Drawer>
        {layer && <Section title="About this layer">
          <p className="text-xs leading-relaxed text-muted">{layer.label}: {layer.kind}; {layer.n_cells.toLocaleString("en-US")} cells.{layer.cv_metrics && <> Spatial cross-validation AUC <span className="num">{fmt(layer.cv_metrics.AUC)}</span> (95 % interval <span className="num">{fmt(layer.cv_metrics.AUC_lo)} to {fmt(layer.cv_metrics.AUC_hi)}</span>).</>} Susceptibility is a relative ranking, not a probability. No per-cell uncertainty surface exists for these models.</p>
          <div className="mt-2"><Disclaimer /></div>
        </Section>}
      </>}
    />
  );
}
