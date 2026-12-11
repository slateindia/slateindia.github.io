"use client";
import { Section, YesNo } from "@/components/ui";
import { fmt } from "@/lib/api";

function Bars({ rows, max }: { rows: { label: string; contribution: number; value?: number }[]; max: number }) {
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_92px_44px] items-center gap-2 text-xs">
          <span className="truncate" title={r.label}>{r.label}{r.value !== undefined && <span className="num text-faint"> {fmt(r.value, 2)}</span>}</span>
          <div className="relative h-2.5">
            <div className="absolute inset-y-0 left-1/2 w-px bg-faint/50" />
            <div className="absolute inset-y-0 rounded-sm" style={{ background: r.contribution >= 0 ? "#173f6b" : "#8fabc6",
              left: r.contribution >= 0 ? "50%" : `${50 - (50 * Math.abs(r.contribution)) / max}%`, width: `${(50 * Math.abs(r.contribution)) / max}%` }} />
          </div>
          <span className="num text-right">{r.contribution >= 0 ? "+" : ""}{fmt(r.contribution, 2)}</span>
        </div>
      ))}
    </div>
  );
}

const ordinal = (x: number) => { const n = Math.min(99, Math.floor(x));   // whole percentiles; the top cell is "99th", not "100th"
  const t = n % 100; return n + (t >= 11 && t <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"); };

/** Feature contributions to the PIBE score of one cell. */
export function SusceptibilityWhy({ w }: { w: any }) {
  if (!w?.available) return <p className="text-sm text-muted">Feature contributions are not available for this cell.</p>;
  const max = Math.max(...[...w.raising, ...w.lowering, ...w.groups].map((f: any) => Math.abs(f.contribution)), 1e-9);
  return (
    <div className="space-y-3">
      <div><div className="label mb-1">Raising the score</div><Bars rows={w.raising} max={max} /></div>
      {w.lowering.length > 0 && <div><div className="label mb-1">Lowering the score</div><Bars rows={w.lowering} max={max} /></div>}
      <div><div className="label mb-1">By predictor group</div><Bars rows={w.groups.map((g: any) => ({ label: g.group, contribution: g.contribution }))} max={max} /></div>
      <p className="text-xs leading-relaxed text-muted">Each bar shows how far one input moves this cell's score up or down from the average cell (SHAP values, in log-odds, from exact TreeSHAP averaged over the three ensemble members; base value {fmt(w.base_log_odds, 2)}); the input's value is in grey. Population and built-up area, which mostly reflect where landslides get reported, are set to the national median for every cell, so their bars are the same everywhere and do not change the ranking of cells.</p>
    </div>
  );
}

/** Component-by-component explanation of one cell-day, as side-panel sections. */
export default function WhyPanel({ why }: { why: any }) {
  if (!why) return null;
  const s = why.threshold.sact, t = why.threshold.tier1;
  const rows = [["SACT", s], ...(t.method.startsWith("SACT") ? [] : [[t.method, t]])] as [string, any][];
  return (
    <>
      <Section title="Why this susceptibility" aside={why.susceptibility.pibe_class ? `${why.susceptibility.pibe_class} at this point, ${ordinal(100 * why.susceptibility.pibe_percentile)} percentile` : undefined}>
        <SusceptibilityWhy w={why.susceptibility.contributions} />
      </Section>
      <Section title="Why this rainfall assessment">
        <p className="text-sm leading-relaxed">{why.rainfall}</p>
        <table className="mt-2.5 w-full text-xs">
          <thead><tr className="text-left text-muted"><th className="pb-1 font-medium">Threshold</th><th className="pb-1 text-right font-medium">Danger level</th><th className="pb-1 text-right font-medium">Rain received</th><th className="pb-1 text-right font-medium">Exceeded</th></tr></thead>
          <tbody>{rows.map(([n, r]) => (
            <tr key={n}><td className="py-0.5">{n}</td><td className="num text-right">{r.threshold_E_mm != null ? `${fmt(r.threshold_E_mm, 1)} mm` : "no event"}</td>
              <td className="num text-right">{fmt(r.observed_E_mm, 1)} mm</td><td className="text-right"><YesNo v={r.exceeded} /></td></tr>))}</tbody>
        </table>
        <p className="mt-2 text-xs leading-relaxed text-muted">Danger level: the event rainfall (critical E) that the threshold requires for an event of this duration; rain received: the event rainfall so far (E). The danger level rises with duration, and in the monsoon an event can last for weeks, so a day with little rain can still belong to an event whose total is above it. Frequentist E-D (T5) is placed so that 5 % of past landslide-triggering events lie below it. SACT probability given an ongoing event: <span className="num">{fmt(s.probability_given_event, 5)}</span> (it alerts above <span className="num">{fmt(s.p_star, 5)}</span>; a ranking value, not the chance of a landslide). Exceedance is historical; it does not mean a landslide will occur.</p>
      </Section>
      <Section title="Why this nowcast">
        <p className="text-sm leading-relaxed">{why.ml.model} scores this cell-day <span className="num">{fmt(why.ml.score, 4)}</span>, {why.ml.percentile_among_cells_today >= 1 ? "the highest of all cells on the same day" : <>at or above <span className="num">{fmt(100 * why.ml.percentile_among_cells_today, 1)} %</span> of cells on the same day</>}. The score is a ranking value, not a calibrated probability.</p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{why.ml.model} is a machine-learning model trained on rainfall, terrain and past landslide days of 2007 to 2012; it scores every rainfall cell every day, and a higher score means the day looks more like past landslide days.</p>
      </Section>
      <Section title="Historical context">
        <p className="text-sm leading-relaxed">{why.history.text}</p>
        {why.history.scope && <p className="mt-1.5 text-xs text-muted">Counts refer to {why.history.scope}.</p>}
      </Section>
      <Section><p className="text-xs leading-relaxed text-muted">Feature contributions describe model behaviour and should not be interpreted as proof of physical causation.</p></Section>
    </>
  );
}
