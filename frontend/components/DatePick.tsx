"use client";
import { useEffect, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { get } from "@/lib/api";
import { KEY_EVENTS } from "@/lib/places";

const shift = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

/**
 * Date control limited to the archived IMD record. It never substitutes another date.
 * Key dates jump to a documented disaster; with onEvent the caller also moves to its location.
 */
export default function DatePick({ value, onChange, onEvent }: { value: string; onChange: (d: string) => void; onEvent?: (e: { date: string; lat: number; lon: number }) => void }) {
  const [range, setRange] = useState<[string, string] | null>(null);
  useEffect(() => { get("/api/health").then((h) => setRange(h.rainfall_range)).catch(() => null); }, []);
  const [msg, setMsg] = useState<string | null>(null);
  const ok = (d: string) => !!d && (!range || (d >= range[0] && d <= range[1]));
  const set = (d: string) => {
    if (ok(d)) { setMsg(null); onChange(d); }
    else if (d && range) setMsg(`The rainfall record covers ${range[0]} to ${range[1]}.`);   // say why nothing happened
  };
  return (
    <div className="flex flex-col gap-1">
      <span className="label">Date{range && <span className="font-normal text-faint"> · record {range[0].slice(0, 4)} to {range[1].slice(0, 4)}</span>}</span>
      <div className="flex items-center gap-1">
        <button className="btn-quiet w-8 px-0 disabled:opacity-40" disabled={!!range && value <= range[0]} onClick={() => set(shift(value, -1))} aria-label="Previous day"><CaretLeft size={14} /></button>
        <input type="date" className="field num" value={value} min={range?.[0]} max={range?.[1]} onChange={(e) => set(e.target.value)} aria-label="Date" />
        <button className="btn-quiet w-8 px-0 disabled:opacity-40" disabled={!!range && value >= range[1]} onClick={() => set(shift(value, 1))} aria-label="Next day"><CaretRight size={14} /></button>
        <select className="field w-28 text-muted" value="" aria-label="Jump to a documented event"
          onChange={(e) => { const k = KEY_EVENTS[+e.target.value]; if (!k) return; onEvent ? onEvent(k) : set(k.date); }}>
          <option value="">Key dates</option>
          {KEY_EVENTS.map((k, i) => <option key={k.label} value={i}>{k.label}</option>)}
        </select>
      </div>
      {msg && <span role="alert" className="text-2xs text-[#7a2e1c]">{msg}</span>}
    </div>
  );
}
