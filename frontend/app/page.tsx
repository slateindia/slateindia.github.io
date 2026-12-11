"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import MapView, { Legend } from "@/components/MapView";
import SiteFooter from "@/components/SiteFooter";
import { get, suscPng, SUSC_COLORS } from "@/lib/api";

const ROUTES: [string, string, string][] = [
  ["/susceptibility", "Susceptibility", "Where are slopes predisposed to fail?"],
  ["/thresholds", "Rainfall thresholds", "Does this rainfall resemble conditions that triggered landslides before?"],
  ["/nowcast", "ML nowcast", "Which rainfall cells rank highest on a given day?"],
  ["/two-tier", "Two-tier map", "Where do thresholds, nowcast and susceptibility agree?"],
  ["/events", "Historical events", "How did the models behave in Kerala 2018 and Himachal Pradesh 2023?"],
];

export default function Home() {
  const [L, setL] = useState<any>(null);
  const [n, setN] = useState<any>(null);
  useEffect(() => {
    get("/api/susceptibility/layers").then(setL).catch(() => null);
    get("/api/comparison").then((c) => setN(c.numbers)).catch(() => null);
  }, []);
  const bounds: [number, number, number, number] | null = L ? [L.west, L.north - L.nrows * L.res, L.west + L.ncols * L.res, L.north] : null;
  const stats: [string, string][] = n ? [
    [n.n_records_clean, "landslide records, 1995 to 2025"],
    ["35 years", "of daily rainfall on a 0.25° grid"],
    [`${n.pop_exposed_total} million`, "people in the two highest susceptibility classes"],
    [n.n_test_days, "cell-days in the independent test period"],
  ] : [];
  return (
    <>
      <main className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid gap-8 py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-10">
          <div className="flex flex-col">
            <h1 className="max-w-[18ch] text-4xl font-semibold leading-[1.08] tracking-tight md:text-5xl">Landslide susceptibility and rainfall triggering across India</h1>
            <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted">Explore where slopes are predisposed to fail and how any day's rainfall since 1991 compares with conditions that triggered landslides.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/analyze" className="btn h-10 px-4">Analyze a location</Link>
              <Link href="/manual" className="btn-quiet h-10 px-4">Read the manual</Link>
            </div>
            <nav className="mt-10 border-t border-line" aria-label="Tools">
              {ROUTES.map(([h, t, q]) => (
                <Link key={h} href={h} className="group flex items-center justify-between gap-4 border-b border-line py-3 transition-colors hover:bg-white">
                  <span><span className="block text-sm font-medium">{t}</span><span className="block text-sm text-muted">{q}</span></span>
                  <ArrowRight size={16} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </Link>
              ))}
            </nav>
          </div>
          <div className="overflow-hidden rounded-md border border-line bg-white">
            <MapView className="h-[58dvh] min-h-[380px] lg:h-full" image={bounds ? { url: suscPng("pibe", "class"), bounds } : null}
              legend={<Legend title="Susceptibility class, share of land area" items={(L?.classes ?? []).map((c: string, i: number) => [SUSC_COLORS[i], `${c} · ${L.class_area_share[i]} %`])} />} />
          </div>
        </div>
        {n && (
          <dl className="grid grid-cols-2 border-y border-line md:grid-cols-4 md:divide-x md:divide-line">
            {stats.map(([v, l]) => (
              <div key={l} className="px-1 py-5 md:px-5 md:first:pl-0">
                <dd className="num text-2xl font-medium tracking-tight">{v}</dd>
                <dt className="mt-1 text-sm text-muted">{l}</dt>
              </div>
            ))}
          </dl>
        )}
        <div className="grid gap-8 py-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <h2 className="text-xl font-semibold tracking-tight">What makes the results checkable</h2>
          <div className="space-y-4 text-sm leading-relaxed text-muted">
            <p><span className="font-medium text-ink">Computed in your browser.</span> Rainfall events, thresholds and six nowcast models are evaluated on your device from the archived data. The results match the study's reference implementation.</p>
            <p><span className="font-medium text-ink">Tested against leakage.</span> The susceptibility input to the triggering models was trained only on landslides recorded before the test period. The <Link className="link" href="/leakage">leakage audit</Link> shows what changes when that rule is broken.</p>
            <p><span className="font-medium text-ink">Uncertainty shown, limits stated.</span> Skill is reported with intervals, and separately for <Link className="link" href="/comparison">days within rainfall events</Link>, where thresholds discriminate far less.</p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
