"use client";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "@phosphor-icons/react";
import { Card, Meter, PageHead, Status } from "@/components/ui";
import { fmt, get } from "@/lib/api";
import Read from "@/components/Read";

export default function Leakage() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { get("/api/tables/T_leakage_audit").then(setRows).catch((e) => setErr(e.message)); }, []);
  if (!rows) return <Read narrow><Status loading={!err} error={err} what="Loading the audit" /></Read>;
  const Change = ({ a, b }: { a: number; b: number }) => (b < a - 0.005 ? <ArrowDown size={12} weight="bold" aria-label="lower" /> : b > a + 0.005 ? <ArrowUp size={12} weight="bold" aria-label="higher" /> : <ArrowRight size={12} className="text-faint" aria-label="unchanged" />);
  return (
    <Read narrow>
      <PageHead title="Leakage audit" sub="The same two models, driven by two versions of the susceptibility input: one trained on landslides of all years, which had therefore seen the test period, and one frozen on records dated 2012 or earlier." />
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[["SACT threshold", "SACT_fullperiod_S", "SACT_frozen_S"], ["PI-GBM nowcast", "PIGBM_fullperiod_S", "PIGBM_frozen_S"]].map(([m, a, b]) => (
            <Card key={m} title={m}>
              <table className="w-full text-xs">
                <thead><tr className="text-left text-muted"><th className="pb-1.5 font-medium" /><th className="pb-1.5 text-right font-medium">All years</th><th /><th className="pb-1.5 pl-1 font-medium">Frozen</th></tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.quantity} className="border-t border-line">
                    <td className="py-1.5 pr-2 leading-snug">{String(r.quantity).replace("Test ", "").replace(" (5 % budget)", "").replace(/^./, (x) => x.toUpperCase())}</td>
                    <td className="num text-right text-muted">{fmt(r[a])}</td><td className="px-1.5"><Change a={r[a]} b={r[b]} /></td>
                    <td className="w-[46%]"><Meter v={r[b]} ghost={r[a]} /></td></tr>))}</tbody>
              </table>
            </Card>
          ))}
        </div>
        <p className="text-xs text-muted">Bars: frozen input in navy over the all-years input in light blue. Test period 2013 to 2025; hindcast values are AUC at the 5 % alert budget.</p>
        <Card title="What this shows">
          <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
            <li>Out-of-fold prediction in space did not stop later landslide information from entering the susceptibility input.</li>
            <li>With the all-years input, SACT looked markedly better, above all in the Kerala 2018 hindcast. With the frozen input the gain disappeared: it came from later landslides, not from skill.</li>
            <li>PI-GBM changed little, so its detection advantage does not rest on the leaky input.</li>
            <li>Controlling label leakage is not a full historical hindcast: several predictor layers, such as WorldCover 2021 and WorldPop 2020, describe the present and were not reconstructed to 2012.</li>
          </ul>
        </Card>
      </div>
    </Read>
  );
}
