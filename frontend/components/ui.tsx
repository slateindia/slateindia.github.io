"use client";
import { ReactNode, useState } from "react";
import { CaretRight, Info } from "@phosphor-icons/react";
import { fmt } from "@/lib/api";

export const GLOSSARY: Record<string, string> = {
  A30: "Accumulated rainfall during the 30 days before the start of the ongoing rainfall event.",
  MAP: "Mean annual precipitation (IMD 1991-2025 climatology).",
  S: "Frozen pre-2013 susceptibility percentile used for the label-leakage-controlled triggering analysis (90th percentile of 0.05° scores in the IMD cell).",
  E: "Rainfall accumulated from the start of the ongoing rainfall event to the selected day.",
  D: "Duration of the ongoing rainfall event in days (0 when no event is ongoing). An event starts on a wet day (at least 1 mm) and ends after 2 dry days.",
  TSS: "True skill statistic = probability of detection minus probability of false detection.",
  POD5: "Probability of detection when about 5 % of calibration cell-days are on alert (the 5 % alert budget). Not a 5 % probability.",
  AUC: "Area under the ROC curve.",
  AP: "Average precision; its no-skill value equals the recorded-positive fraction.",
};

/** Term with its definition: shown on mouse hover (title) and toggled by a tap or a click for touch screens. */
export function Tip({ term, children }: { term: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const def = GLOSSARY[term] ?? term;
  return (
    <span className="relative">
      <button type="button" onClick={() => setOpen(!open)} onBlur={() => setOpen(false)} aria-expanded={open} title={def}
        className="cursor-help text-left underline decoration-dotted underline-offset-2">{children ?? term}</button>
      {open && <span role="tooltip" className="absolute left-0 top-full z-20 mt-1 block w-56 rounded-md bg-ink px-2.5 py-1.5 text-xs font-normal leading-snug text-white shadow-lg">{def}</span>}
    </span>
  );
}

/** Research-output notice. `strong` is the full statement used on pages that combine products. */
export function Disclaimer({ strong = false }: { strong?: boolean }) {
  return (
    <p className={`flex items-start gap-1.5 text-xs text-muted ${strong ? "rounded-md bg-wash px-2.5 py-2 text-ink" : ""}`}>
      <Info size={14} className="mt-px shrink-0" />
      <span>{strong ? "Experimental research framework. Model output for research and teaching, not an official landslide warning." : "Research model output. Not an official landslide warning."}</span>
    </p>
  );
}

/** Page container for reading pages (evidence, methods, data). */
export function Page({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return <main className={`mx-auto px-4 py-8 md:px-6 ${narrow ? "max-w-4xl" : "max-w-7xl"}`}>{children}</main>;
}

export function PageHead({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {sub && <p className="mt-1.5 max-w-[72ch] text-sm leading-relaxed text-muted">{sub}</p>}
    </header>
  );
}

/** Titled block on reading pages. Flat by default; `plain` drops the surface entirely. */
export function Card({ title, children, className = "" }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 rounded-md border border-line bg-white p-4 ${className}`}>
      {title && <h2 className="mb-3 text-sm font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** Section inside a workspace side panel: separated by a hairline, no nested boxes. */
export function Section({ title, children, aside }: { title?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4 last:border-b-0">
      {title && <div className="mb-2.5 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold">{title}</h2>{aside && <span className="text-xs text-muted">{aside}</span>}</div>}
      {children}
    </section>
  );
}

export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="text-sm">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex items-baseline justify-between gap-4 py-1">
          <dt className="shrink-0 text-muted">{k}</dt>
          <dd className={`min-w-0 break-words text-right text-[13px] ${typeof v === "string" && /^[#+\-−]?\d/.test(v) ? "num" : ""}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Readable names for the column keys of the study's result tables. */
export const COLS: Record<string, string> = {
  model: "Model", method: "Method", variant: "Variant", "Unnamed: 0": "Model", POD5: "POD at 5 % budget", alert_rate: "Alert rate", alert: "Alert rate",
  precision_top1: "Precision, top 1 %", recall_top5: "Recall, top 5 %", flat_top10: "Flat terrain in top 10 %", builtup_top10: "Built-up in top 10 %",
  popdens_top10_median: "Median population density in top 10 %", spearman_with_PIBE: "Rank correlation with PIBE", AUC_catalogue: "AUC, catalogue records",
  AUC_mapped: "AUC, mapped inventories", buffer_cells: "Buffer (cells)", positive_cells: "Positive cells", background_cells: "Background cells",
  RF_AUC: "RF AUC", RF_AP: "RF AP", PIBE_AUC: "PIBE AUC", PIBE_AP: "PIBE AP", "LORO_NW Himalaya": "Transfer: NW Himalaya", "LORO_NE India": "Transfer: NE India",
  "LORO_Western Ghats": "Transfer: Western Ghats", LORO_mean: "Transfer: mean",
};

/** Names of the susceptibility model variants as they appear in the study's tables. */
export const MODEL_NAMES: Record<string, string> = {
  "TRIGRS-MC": "TRIGRS, Monte Carlo", FR: "Frequency ratio", LR: "Logistic regression", RF: "Random forest", V0: "Boosting ensemble",
  V1: "+ process-based features", V2: "+ source weights", V3: "+ monotone constraints", PIBE: "PIBE (+ reporting adjustment)", Blend: "Nested blend (exploratory)",
};

/** Merge x, x_lo, x_hi into one text column "x (lo to hi)" for the keys given. */
export function withIntervals(rows: any[], keys: string[], digits = 3) {
  return rows.map((r) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, r[k] == null ? "" : r[`${k}_lo`] == null ? fmt(r[k], digits) : `${fmt(r[k], digits)} (${fmt(r[`${k}_lo`], digits)} to ${fmt(r[`${k}_hi`], digits)})`])) }));
}

/** Generic table from records; numeric cells formatted to `digits`. */
export function Table({ rows, cols, digits = 3, labels = {} }: { rows: any[]; cols?: string[]; digits?: number; labels?: Record<string, string> }) {
  if (!rows?.length) return <p className="text-sm text-muted">No data.</p>;
  const c = cols ?? Object.keys(rows[0]);
  labels = { ...COLS, ...labels };
  const whole = Object.fromEntries(c.map((k) => [k, rows.every((r) => typeof r[k] !== "number" || Number.isInteger(r[k]))]));   // count columns
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>{c.map((k) => <th key={k} className={`whitespace-nowrap border-b border-ink/70 px-2 py-1.5 font-medium ${typeof rows[0][k] === "number" ? "text-right" : "text-left"}`}>{(labels[k] ?? k).replace(/_/g, " ")}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-paper">
              {c.map((k) => <td key={k} className={`whitespace-nowrap px-2 py-1 ${typeof r[k] === "number" ? "num text-right" : /^-?\d/.test(String(r[k] ?? "")) ? "num" : ""}`}>{typeof r[k] === "number" ? (whole[k] ? r[k].toLocaleString("en-US") : fmt(r[k], digits)) : String(r[k] ?? "")}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Loading and error states. Loading shows what is being computed, with a sweep bar. */
export function Status({ loading, error, what = "Computing from the rainfall archive" }: { loading?: boolean; error?: string | null; what?: string }) {
  if (error) return <p role="alert" className="mx-4 my-3 rounded-md border border-[#e3c1b8] bg-[#fbf1ee] px-3 py-2 text-sm text-[#7a2e1c]">{error}</p>;
  if (!loading) return null;
  return (
    <div className="px-4 py-3 [.card_&]:px-0" role="status">
      <div className="text-xs text-muted">{what}</div>
      <div className="mt-1.5 h-0.5 overflow-hidden rounded bg-line"><div className="sweep h-full w-1/3 bg-accent" /></div>
    </div>
  );
}

export function Drawer({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-line last:border-b-0">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-1.5 px-4 py-3 text-left text-sm font-semibold hover:bg-paper">
        <CaretRight size={12} weight="bold" className={`transition-transform ${open ? "rotate-90" : ""}`} />{label}
      </button>
      {open && <div className="px-4 pb-4 text-sm">{children}</div>}
    </div>
  );
}

/** Yes / no state as a compact tag: filled for yes, outlined for no. */
export function YesNo({ v, yes = "Yes", no = "No" }: { v: boolean | null | undefined; yes?: string; no?: string }) {
  if (v === null || v === undefined) return <span className="text-faint">n/a</span>;
  return <span className={`inline-block rounded px-1.5 py-px font-sans text-2xs font-medium ${v ? "bg-accent text-white" : "border border-line text-muted"}`}>{v ? yes : no}</span>;
}

/** Segmented control for two to four mutually exclusive options. */
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label?: string }) {
  return (
    <div className="inline-flex h-8 rounded-md border border-line bg-white p-0.5" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} aria-pressed={value === v}
          className={`rounded px-2.5 text-xs transition-colors ${value === v ? "bg-accent text-white" : "text-muted hover:text-ink"}`}>{l}</button>
      ))}
    </div>
  );
}

/** Labelled control for toolbars: small label above the control. */
export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <label className="flex flex-col gap-1"><span className="label">{label}</span>{children}</label>;
}

/** Empty state for a side panel. */
export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-muted">{children}</div>;
}

/**
 * Point estimates with intervals on a common scale: one row per item, a dot at the estimate and a whisker from lo to hi.
 * Used instead of bars because the scales do not start at zero.
 */
export function Intervals({ rows, domain, ticks, digits = 3 }: { rows: { label: string; v: number; lo?: number | null; hi?: number | null; strong?: boolean; rule?: boolean }[]; domain: [number, number]; ticks: number[]; digits?: number }) {
  const x = (v: number) => `${(100 * (Math.min(Math.max(v, domain[0]), domain[1]) - domain[0])) / (domain[1] - domain[0])}%`;
  const grid = "grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2.75rem] items-center gap-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3rem] sm:gap-3";
  return (
    <div className="text-xs">
      {rows.map((r) => (
        <div key={r.label} className={`${grid} py-[3px] ${r.rule ? "mt-1.5 border-t border-line pt-2" : ""}`}>
          <span className={`truncate ${r.strong ? "font-medium text-ink" : "text-muted"}`} title={r.label}>{r.label}</span>
          <div className="relative h-4">
            {ticks.map((t) => <div key={t} className="absolute inset-y-[-3px] w-px bg-line" style={{ left: x(t) }} />)}
            {r.lo != null && r.hi != null && <div className="absolute top-1/2 h-[2px] -translate-y-1/2 rounded bg-[#8fabc6]" style={{ left: x(r.lo), right: `calc(100% - ${x(r.hi)})` }} />}
            <div className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-white" style={{ left: x(r.v) }} />
          </div>
          <span className="num text-right">{fmt(r.v, digits)}</span>
        </div>
      ))}
      <div className={`${grid} mt-1`}>
        <span />
        <div className="relative h-4 border-t border-faint/60">{ticks.map((t, i) => <span key={t} className={`num absolute top-1 -translate-x-1/2 text-2xs text-muted ${i % (ticks.length - 1) ? "hidden sm:inline" : ""}`} style={{ left: x(t) }}>{t}</span>)}</div>
        <span />
      </div>
    </div>
  );
}

/** A score on a 0 to 1 scale as a number with a thin bar. `ghost` draws a second, lighter value behind it for comparison. */
export function Meter({ v, ghost, digits = 3 }: { v: number | null | undefined; ghost?: number | null; digits?: number }) {
  const w = (x: number) => `${100 * Math.min(Math.max(x, 0), 1)}%`;
  return (
    <div className="flex items-center gap-2">
      <span className="num w-11 shrink-0 text-right">{fmt(v, digits)}</span>
      <div className="relative h-1.5 min-w-[3rem] flex-1 rounded bg-paper">
        {ghost != null && <div className="absolute inset-y-0 left-0 rounded bg-[#b7c8d8]" style={{ width: w(ghost) }} />}
        {v != null && <div className="absolute inset-y-0 left-0 rounded bg-accent" style={{ width: w(v) }} />}
      </div>
    </div>
  );
}
