"use client";
import { useEffect, useState } from "react";
import { Card, Meter, PageHead, Status, Table } from "@/components/ui";
import { get } from "@/lib/api";
import Read from "@/components/Read";

// the setting of each factor that the study uses
const USED: Record<string, string> = { "no-rain gap G (days)": "2", "susceptibility percentile in IMD cell": "90th", "antecedent window (days)": "30", "Predictors included": "E, D, MAP, A30, S (SACT)" };
const TITLE: Record<string, string> = { "no-rain gap G (days)": "Dry days that end an event (G)", "susceptibility percentile in IMD cell": "Susceptibility percentile taken within the rainfall cell",
  "antecedent window (days)": "Antecedent rainfall window (days)", "Predictors included": "Predictors included" };
// labels of the threshold parameters as archived (one of them was stored with a broken character encoding)
const PARAM: Record<string, string> = { "ln Î±": "ln α", "beta D": "β (duration)", "gamma A": "γ (antecedent rainfall)", "delta MAP": "δ (mean annual rainfall)", "eps S": "ε (susceptibility)" };

/** b_E, A_30 and the like with real subscripts. */
const sub = (t: string) => t.split(/_(\w+)/).map((x, i) => (i % 2 ? <sub key={i}>{x}</sub> : x));

function Settings({ rows, used }: { rows: any[]; used?: string }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-xs">
      <thead><tr className="text-left text-muted"><th className="pb-1.5 font-medium">Setting</th><th className="pb-1.5 pl-3 font-medium">TSS</th><th className="pb-1.5 pl-3 font-medium">AUC</th><th className="pb-1.5 pl-3 font-medium">POD at 5 % budget</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.label} className={r.label === used ? "font-medium" : ""}>
          <td className="whitespace-nowrap py-1 pr-2">{String(r.label).replace(" (SACT)", "")}{r.label === used && <span className="ml-1.5 rounded bg-wash px-1 py-px text-2xs font-normal text-accent">used</span>}</td>
          <td className="pl-3"><Meter v={r.TSS} /></td><td className="pl-3"><Meter v={r.AUC} /></td><td className="pl-3"><Meter v={r.POD5} /></td>
        </tr>))}</tbody>
    </table></div>
  );
}

export default function Sensitivity() {
  const [c, setC] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/comparison").then(setC).catch((e) => setErr(e.message)); }, []);
  if (!c) return <Read><Status loading={!err} error={err} what="Loading the sensitivity tables" /></Read>;
  const groups: Record<string, any[]> = {};
  for (const r of c.T_sact_sensitivity) (groups[r.factor] ??= []).push({ ...r, label: String(r.value) });
  groups["Predictors included"] = c.T_sact_ablation.map((r: any) => ({ ...r, label: r[Object.keys(r)[0]] }));
  const co = c.sact_coefficients;
  return (
    <Read>
      <PageHead title="Sensitivity" sub="How the SACT threshold and the PIBE susceptibility map respond to the choices made in building them. SACT is scored on the 2013 to 2025 holdout; the setting used in the study is marked." />
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Object.entries(groups).map(([k, rows]) => <Card key={k} title={TITLE[k] ?? k}><Settings rows={rows} used={USED[k]} /></Card>)}
        </div>
        {co && <Card title="SACT coefficients and the exponents of its closed-form threshold">
          <div className="overflow-x-auto"><table className="w-full border-collapse text-xs">
            <thead><tr>{co.header.map((h: string, i: number) => <th key={i} className="whitespace-nowrap border-b border-ink/70 px-2 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>{co.rows.map((r: string[]) => <tr key={r[0]} className="hover:bg-paper">{r.map((v, i) => <td key={i} className={`whitespace-nowrap px-2 py-1 ${/^-?\d/.test(v) ? "num" : ""}`}>{v === "-" ? "" : sub(PARAM[v] ?? v)}</td>)}</tr>)}</tbody>
          </table></div>
          <p className="mt-2 max-w-[90ch] text-xs leading-relaxed text-muted">{sub(co.footnote)}</p></Card>}
        <Card title="PIBE: which reporting covariate is held fixed"><Table rows={c.T_bias_sensitivity} />
          <p className="mt-2 text-xs leading-relaxed text-muted">The adjusted variants rank the country almost identically, so the map does not depend on which reporting covariate is fixed.</p></Card>
        <Card title="Buffer of excluded cells around recorded landslides"><Table rows={c.T_buffer_sensitivity} />
          <p className="mt-2 text-xs leading-relaxed text-muted">Average precision depends on the buffer; the ranking of the models does not.</p></Card>
      </div>
    </Read>
  );
}
