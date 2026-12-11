"use client";
import { useEffect, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { get } from "@/lib/api";

/** Days with documented rainfall-triggered landslide disasters, as shortcuts. */
const KEY_DATES: [string, string][] = [
  ["2013-06-17", "Kedarnath, Uttarakhand (17 Jun 2013)"],
  ["2018-08-16", "Kerala floods (16 Aug 2018)"],
  ["2023-07-10", "Himachal Pradesh (10 Jul 2023)"],
  ["2023-08-14", "Himachal Pradesh (14 Aug 2023)"],
];

const shift = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

/** Date control limited to the archived IMD record. It never substitutes another date. */
export default function DatePick({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const [range, setRange] = useState<[string, string] | null>(null);
  useEffect(() => { get("/api/health").then((h) => setRange(h.rainfall_range)).catch(() => null); }, []);
  const set = (d: string) => { if (d && (!range || (d >= range[0] && d <= range[1]))) onChange(d); };
  return (
    <div className="flex flex-col gap-1">
      <span className="label">Date{range && <span className="font-normal text-faint"> · record {range[0].slice(0, 4)} to {range[1].slice(0, 4)}</span>}</span>
      <div className="flex items-center gap-1">
        <button className="btn-quiet w-8 px-0" onClick={() => set(shift(value, -1))} aria-label="Previous day"><CaretLeft size={14} /></button>
        <input type="date" className="field num" value={value} min={range?.[0]} max={range?.[1]} onChange={(e) => set(e.target.value)} aria-label="Date" />
        <button className="btn-quiet w-8 px-0" onClick={() => set(shift(value, 1))} aria-label="Next day"><CaretRight size={14} /></button>
        <select className="field w-28 text-muted" value="" onChange={(e) => set(e.target.value)} aria-label="Jump to a documented event">
          <option value="">Key dates</option>
          {KEY_DATES.map(([d, l]) => <option key={d} value={d}>{l}</option>)}
        </select>
      </div>
    </div>
  );
}
