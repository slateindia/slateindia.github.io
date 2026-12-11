"use client";
import { useEffect, useState } from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import { Card, KV, PageHead, Status } from "@/components/ui";
import { downloadUrl, get } from "@/lib/api";
import Read from "@/components/Read";

// one line per file or folder, so a reader knows what to open
const DESC: Record<string, string> = {
  "data/grids/pibe_class.tif": "Start here: national susceptibility class map (PIBE, five classes), 0.05°, GeoTIFF for GIS.",
  "data/grids/pibe_score.tif": "National susceptibility score (PIBE percentile, 0 to 1), 0.05°.",
  "data/grids/susceptibility_frozen_pre2013.tif": "Susceptibility trained only on landslides up to 2012, used by SACT and PI-GBM.",
  "data/inventory_harmonised.csv": "Start here: the 9,608 harmonised landslide records with date, location, source and type.",
  "data/inventory_raw_workbook.xlsx": "The raw inventory workbook as compiled from the 13 sources.",
  "data/imd_cell_index.csv": "Index of the IMD 0.25° rainfall cells: id, centre, state.",
  "data/predictors_005deg.csv.gz": "The 36 predictors for every 0.05° cell.",
  "data/susceptibility_national_005deg.csv.gz": "Scores of every susceptibility model for every 0.05° cell, as a table.",
  "data/susceptibility_oof_scores_and_folds.csv.gz": "Out-of-fold scores and spatial-block fold of every cell (cross-validation).",
  "data/susceptibility_frozen_pre2013.csv": "The pre-2013 susceptibility as a table.",
  "data/threshold_test_predictions.csv.gz": "Threshold and nowcast outputs for every cell-day of the test period.",
  "data/threshold_panel_celldays.csv.gz": "All cell-days with rainfall-event features (large; Zenodo only).",
  "data/triggering_conditions.csv": "Rainfall event rainfall and duration at each dated landslide.",
  "data/hindcasts": "Event replays of Kerala 2018 and Himachal Pradesh 2023: per cell and per day.",
  "figures": "Figures of the study, as PDF and PNG.",
  "tables": "Tables of the study as CSV (names start with T_); numbers.json holds the numbers quoted in the text.",
};

const size = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} kB`);

export default function Data() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/download").then(setD).catch((e) => setErr(e.message)); }, []);
  // group the files by their folder in the deposit
  const groups: Record<string, any[]> = {};
  for (const f of d?.files ?? []) (groups[f.path.split("/").slice(0, -1).join("/") || "."] ??= []).push(f);
  return (
    <Read narrow>
      <PageHead title="Data" sub="Files of the archived deposit: the harmonised inventory, susceptibility grids as GeoTIFF, predictions, validation tables and figures." />
      <Status loading={!d && !err} error={err} what="Listing the files" />
      {d && !d.available && <Card><p className="text-sm">The data deposit is not installed on this server.</p></Card>}
      {d?.available && (
        <div className="space-y-4">
          {d.zenodo && <p className="text-sm">The full deposit, with the code and the large cell-day tables, is archived at <a className="link" href={d.zenodo}>{d.zenodo.replace("https://", "")}</a>. The data are under the Creative Commons Attribution 4.0 licence (CC BY 4.0): reuse them freely and cite this DOI for the data; cite the software DOI on the About page for the application. The input datasets listed on the About page (rainfall, elevation, soil, land cover, population, faults, earthquakes, geology and the landslide inventories) remain under their own licences; cite them as their providers ask.</p>}
          <Card title="Files">
            {Object.entries(groups).map(([g, files]) => (
              <div key={g} className="mb-3 last:mb-0">
                <div className="label num mb-1">{g}/</div>
                {DESC[g] && <p className="mb-1.5 text-xs text-muted">{DESC[g]}</p>}
                <ul className="divide-y divide-line border-y border-line">{files.map((f: any) => (
                  <li key={f.path} className="flex items-center justify-between gap-3 py-2 text-sm">
                    {f.hosted === false ? <span className="text-muted">{f.path.split("/").pop()} <span className="text-xs text-faint">in the Zenodo deposit only</span></span>
                      : <a className="link inline-flex items-center gap-1.5" href={downloadUrl(f.path)} download><DownloadSimple size={14} />{f.path.split("/").pop()}</a>}
                    {DESC[f.path] && <span className="hidden min-w-0 flex-1 text-xs text-muted sm:block">{DESC[f.path]}</span>}
                    <span className="num shrink-0 text-xs text-muted">{size(f.bytes)}</span>
                  </li>))}</ul>
              </div>))}
          </Card>
          <Card title="Reference system and periods"><KV rows={Object.entries(d.metadata).map(([k, v]) => [k === "crs" ? "Coordinate reference system" : k.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()), k === "evaluation_period" ? "2013-2025 (376 of the 377 landslide days fall in 2013-2016)" : String(v)])} /></Card>
        </div>
      )}
    </Read>
  );
}
