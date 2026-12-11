"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CaretDown, List, X } from "@phosphor-icons/react";

const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

type Item = { href: string; label: string; hint: string };
const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Explore", items: [
    { href: "/susceptibility", label: "Susceptibility", hint: "Where slopes are predisposed to fail" },
    { href: "/thresholds", label: "Rainfall thresholds", hint: "Event rainfall against threshold curves" },
    { href: "/nowcast", label: "ML nowcast", hint: "Daily model scores for every rainfall cell" },
    { href: "/two-tier", label: "Two-tier map", hint: "Thresholds, nowcast and susceptibility combined" },
    { href: "/events", label: "Historical events", hint: "Kerala 2018 and Himachal Pradesh 2023" },
  ] },
  { label: "Evidence", items: [
    { href: "/comparison", label: "Model comparison", hint: "Skill with 95 % intervals" },
    { href: "/leakage", label: "Leakage audit", hint: "What changes when later labels are excluded" },
    { href: "/sensitivity", label: "Sensitivity", hint: "How results respond to modelling choices" },
  ] },
  { label: "Methods", items: [
    { href: "/explainer", label: "How the susceptibility map is built", hint: "PIBE, the bias-adjusted ensemble" },
    { href: "/methods", label: "Methods summary", hint: "Data, models and validation design" },
    { href: "/manual", label: "User manual", hint: "Guide and scientific background, also as PDF" },
  ] },
];
const FLAT: Item[] = [{ href: "/data", label: "Data", hint: "" }, { href: "/about", label: "About", hint: "" }];

export default function SiteNav() {
  const path = (usePathname() || "/").replace(/\/$/, "") || "/";
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { setOpen(null); setDrawer(false); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setDrawer(false); } };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);
  const active = (href: string) => path === href;
  return (
    <header ref={ref} className="sticky top-0 z-30 h-14 border-b border-line bg-white">
      <div className="flex h-full items-center gap-1 px-3 md:px-5">
        <Link href="/" className="mr-3 flex items-center gap-2" aria-label="SLATE home">
          <img src={`${base}/brand/slate-icon-96.png`} alt="" width={28} height={28} className="rounded-md" />
          <span className="text-[15px] font-semibold tracking-tight text-ink">SLATE</span>
        </Link>
        <nav className="hidden items-center lg:flex" aria-label="Primary">
          {GROUPS.map((g) => {
            const here = g.items.some((i) => active(i.href));
            return (
              <div key={g.label} className="relative">
                <button onClick={() => setOpen(open === g.label ? null : g.label)} aria-expanded={open === g.label}
                  className={`flex h-9 items-center gap-1 rounded-md px-2.5 text-sm transition-colors hover:bg-paper ${here ? "font-medium text-ink" : "text-muted"}`}>
                  {g.label}<CaretDown size={12} weight="bold" className={`transition-transform ${open === g.label ? "rotate-180" : ""}`} />
                </button>
                {open === g.label && (
                  <div className="absolute left-0 top-10 w-72 rounded-md border border-line bg-white p-1 shadow-[0_8px_24px_rgba(22,32,43,0.10)]">
                    {g.items.map((i) => (
                      <Link key={i.href} href={i.href} className={`block rounded-md px-2.5 py-2 hover:bg-paper ${active(i.href) ? "bg-wash" : ""}`}>
                        <div className="text-sm font-medium text-ink">{i.label}</div>
                        <div className="text-xs text-muted">{i.hint}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {FLAT.map((i) => <Link key={i.href} href={i.href} className={`flex h-9 items-center rounded-md px-2.5 text-sm hover:bg-paper ${active(i.href) ? "font-medium text-ink" : "text-muted"}`}>{i.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/analyze" className="btn">Analyze a location</Link>
          <button className="btn-quiet w-8 px-0 lg:hidden" onClick={() => setDrawer(!drawer)} aria-label="Menu">{drawer ? <X size={16} /> : <List size={16} />}</button>
        </div>
      </div>
      {drawer && (
        <div className="absolute inset-x-0 top-14 max-h-[calc(100dvh-3.5rem)] overflow-auto border-b border-line bg-white p-3 lg:hidden">
          {GROUPS.map((g) => (
            <div key={g.label} className="mb-3">
              <div className="label px-2 pb-1">{g.label}</div>
              {g.items.map((i) => <Link key={i.href} href={i.href} className={`block rounded-md px-2 py-1.5 text-sm ${active(i.href) ? "bg-wash font-medium" : ""}`}>{i.label}</Link>)}
            </div>
          ))}
          {FLAT.map((i) => <Link key={i.href} href={i.href} className="block rounded-md px-2 py-1.5 text-sm">{i.label}</Link>)}
        </div>
      )}
    </header>
  );
}
