"use client";
import { useEffect, useState } from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import { Card, KV, PageHead, Status } from "@/components/ui";
import { downloadUrl, get } from "@/lib/api";
import Read from "@/components/Read";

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
          {d.zenodo && <p className="text-sm">The full deposit, with the code and the large cell-day tables, is archived at <a className="link" href={d.zenodo}>{d.zenodo.replace("https://", "")}</a>.</p>}
          <Card title="Files">
            {Object.entries(groups).map(([g, files]) => (
              <div key={g} className="mb-3 last:mb-0">
                <div className="label num mb-1">{g}/</div>
                <ul className="divide-y divide-line border-y border-line">{files.map((f: any) => (
                  <li key={f.path} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                    {f.hosted === false ? <span className="text-muted">{f.path.split("/").pop()} <span className="text-xs text-faint">in the Zenodo deposit only</span></span>
                      : <a className="link inline-flex items-center gap-1.5" href={downloadUrl(f.path)} download><DownloadSimple size={14} />{f.path.split("/").pop()}</a>}
                    <span className="num shrink-0 text-xs text-muted">{size(f.bytes)}</span>
                  </li>))}</ul>
              </div>))}
          </Card>
          <Card title="Reference system and periods"><KV rows={Object.entries(d.metadata).map(([k, v]) => [k === "crs" ? "Coordinate reference system" : k.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()), String(v)])} /></Card>
        </div>
      )}
    </Read>
  );
}
