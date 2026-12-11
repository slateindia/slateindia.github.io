"use client";
import { ReactNode, useEffect, useRef, useState } from "react";
import maplibregl, { Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Stack } from "@phosphor-icons/react";
import { INDIA_BOUNDS, statesUrl } from "@/lib/api";

export type Overlay = { url: string; bounds: [number, number, number, number]; opacity?: number };
export type GeoLayer = { data: any; color: any; opacity?: number; outline?: boolean };

type Props = {
  image?: Overlay | null;
  geo?: GeoLayer | null;
  points?: [number, number][];
  marker?: [number, number] | null;
  /** centre [lat, lon] of a 0.25 degree rainfall cell to outline */
  cell?: [number, number] | null;
  /** id of the selected geo feature (IMD cell), outlined on the map */
  selected?: number | null;
  onClick?: (lat: number, lon: number, props?: any, id?: number) => void;
  fit?: [[number, number], [number, number]] | null;
  busy?: boolean;
  legend?: ReactNode;
  className?: string;
};

const OSM = { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap contributors" } as any;
const NOTE = "Boundaries are indicative only";

export default function MapView({ image, geo, points, marker, cell, selected, onClick, fit, busy, legend, className = "h-full min-h-[320px]" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const mk = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [base, setBase] = useState(true);
  const [showStates, setShowStates] = useState(true);
  const [menu, setMenu] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  useEffect(() => { if (window.innerWidth < 640) setShowLegend(false); }, []);   // folded on phones, where it would cover the map
  const click = useRef(onClick);
  click.current = onClick;
  const fitRef = useRef(fit);
  fitRef.current = fit;

  useEffect(() => {
    const m = new maplibregl.Map({
      container: box.current!,
      style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#eef1f4" } }] },
      bounds: INDIA_BOUNDS,
      fitBoundsOptions: { padding: 16 },
      attributionControl: false,
    });
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: NOTE }), "bottom-right");
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");
    m.on("error", (e) => console.error("map:", e.error?.message ?? e));
    m.on("load", () => {
      m.addSource("states", { type: "geojson", data: statesUrl() });
      setReady(true);
    });
    m.on("click", (e) => {
      const f = m.getLayer("geo-fill") ? m.queryRenderedFeatures(e.point, { layers: ["geo-fill"] })[0] : undefined;
      click.current?.(e.lngLat.lat, e.lngLat.lng, f?.properties, f?.id as number | undefined);
    });
    m.on("mousemove", (e) => {
      const over = m.getLayer("geo-fill") && m.queryRenderedFeatures(e.point, { layers: ["geo-fill"] }).length > 0;
      m.getCanvas().style.cursor = click.current ? (over || !m.getLayer("geo-fill") ? "crosshair" : "") : "";
    });
    // until the user moves the map, keep India framed as the container settles to its final size
    let moved = false;
    m.on("movestart", (e: any) => { if (e.originalEvent) moved = true; });
    const ro = new ResizeObserver(() => { m.resize(); if (!moved && !fitRef.current) m.fitBounds(INDIA_BOUNDS, { padding: 16, duration: 0 }); });
    ro.observe(box.current!);
    map.current = m;
    return () => { ro.disconnect(); m.remove(); };
  }, []);

  // basemap
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    if (m.getLayer("base")) m.removeLayer("base");
    if (m.getSource("base")) m.removeSource("base");
    if (base) {
      m.addSource("base", OSM);
      const before = ["img", "geo-fill", "pts", "states"].find((l) => m.getLayer(l));
      m.addLayer({ id: "base", type: "raster", source: "base", paint: { "raster-saturation": -0.85, "raster-opacity": 0.65, "raster-contrast": -0.1 } }, before);
    }
  }, [ready, base]);

  // raster overlay (0.05 degree grid)
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    if (m.getLayer("img")) m.removeLayer("img");
    if (m.getSource("img")) m.removeSource("img");
    if (image) {
      const [w, s, e, n] = image.bounds;
      m.addSource("img", { type: "image", url: image.url, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
      const before = ["geo-fill", "pts", "states"].find((l) => m.getLayer(l));
      m.addLayer({ id: "img", type: "raster", source: "img", paint: { "raster-opacity": image.opacity ?? 0.85, "raster-resampling": "nearest", "raster-fade-duration": 0 } }, before);
    }
  }, [ready, image?.url]);
  useEffect(() => { const m = map.current; if (ready && m?.getLayer("img")) m.setPaintProperty("img", "raster-opacity", image?.opacity ?? 0.85); }, [ready, image?.opacity]);

  // vector layer (IMD 0.25 degree cells)
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    for (const l of ["geo-sel", "geo-line", "geo-fill"]) if (m.getLayer(l)) m.removeLayer(l);
    if (m.getSource("geo")) m.removeSource("geo");
    if (geo?.data) {
      m.addSource("geo", { type: "geojson", data: geo.data });
      const before = ["pts", "states"].find((l) => m.getLayer(l));
      m.addLayer({ id: "geo-fill", type: "fill", source: "geo", paint: { "fill-color": geo.color, "fill-opacity": geo.opacity ?? 0.8, "fill-antialias": false } }, before);
      if (geo.outline) m.addLayer({ id: "geo-line", type: "line", source: "geo", paint: { "line-color": "#ffffff", "line-width": 0.3 } }, before);
      m.addLayer({ id: "geo-sel", type: "line", source: "geo", filter: ["==", ["id"], selected ?? -1], paint: { "line-color": "#16202b", "line-width": 2 } });
    }
  }, [ready, geo?.data, JSON.stringify(geo?.color), geo?.opacity]);
  useEffect(() => { const m = map.current; if (ready && m?.getLayer("geo-sel")) m.setFilter("geo-sel", ["==", ["id"], selected ?? -1]); }, [ready, selected, geo?.data]);

  // mapped landslides
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    if (m.getLayer("pts")) m.removeLayer("pts");
    if (m.getSource("pts")) m.removeSource("pts");
    if (points?.length) {
      m.addSource("pts", { type: "geojson", data: { type: "FeatureCollection", features: points.map(([la, lo]) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lo, la] } })) } });
      m.addLayer({ id: "pts", type: "circle", source: "pts", paint: { "circle-radius": 1.6, "circle-color": "#16202b", "circle-opacity": 0.55 } }, m.getLayer("states") ? "states" : undefined);
    }
  }, [ready, points]);

  // outline of one rainfall cell
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    if (m.getLayer("cell")) m.removeLayer("cell");
    if (m.getSource("cell")) m.removeSource("cell");
    if (cell) {
      const [la, lo] = cell, h = 0.125;
      m.addSource("cell", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[lo - h, la - h], [lo + h, la - h], [lo + h, la + h], [lo - h, la + h], [lo - h, la - h]]] } } });
      m.addLayer({ id: "cell", type: "line", source: "cell", paint: { "line-color": "#16202b", "line-width": 1.5 } });
    }
  }, [ready, cell?.[0], cell?.[1]]);

  // state boundaries stay on top
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    if (m.getLayer("states")) m.removeLayer("states");
    if (showStates) m.addLayer({ id: "states", type: "line", source: "states", paint: { "line-color": "#3c4856", "line-width": 0.6, "line-opacity": 0.75 } });
  }, [ready, showStates]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    mk.current?.remove();
    if (marker && Math.abs(marker[0]) <= 90 && Math.abs(marker[1]) <= 180) {   // maplibre throws on out-of-range coordinates (also rejects NaN)
      const el = document.createElement("div");
      el.style.cssText = "width:14px;height:14px;border-radius:50%;background:#173f6b;border:2px solid #fff;box-shadow:0 0 0 1px #16202b";
      mk.current = new maplibregl.Marker({ element: el }).setLngLat([marker[1], marker[0]]).addTo(m);
    }
  }, [marker?.[0], marker?.[1]]);

  useEffect(() => { if (ready && fit) map.current?.fitBounds(fit, { padding: 30, duration: 0 }); }, [ready, JSON.stringify(fit)]);

  return (
    <div className={`relative ${className}`}>
      <div ref={box} className="h-full w-full" />
      {busy && <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-line"><div className="sweep h-full w-1/3 bg-accent" /></div>}
      <div className="absolute left-2 top-2">
        <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Map layers" className="flex h-9 w-9 items-center justify-center rounded-md bg-white shadow-[0_0_0_1px_#dde3ea] hover:bg-paper"><Stack size={15} /></button>
        {menu && (
          <div className="mt-1 w-44 rounded-md bg-white p-2 text-xs shadow-[0_0_0_1px_#dde3ea,0_8px_24px_rgba(22,32,43,0.10)]">
            <label className="flex items-center gap-2 py-1"><input type="checkbox" checked={base} onChange={(e) => setBase(e.target.checked)} /> Street basemap</label>
            <label className="flex items-center gap-2 py-1"><input type="checkbox" checked={showStates} onChange={(e) => setShowStates(e.target.checked)} /> State boundaries</label>
          </div>
        )}
      </div>
      {legend && (showLegend
        ? <div className="absolute left-2 top-[52px] max-w-[210px] rounded-md bg-white/95 p-2.5 text-xs shadow-[0_0_0_1px_#dde3ea] sm:max-w-[250px]">
            <button onClick={() => setShowLegend(false)} className="float-right -mr-1 -mt-1 h-7 w-7 text-muted hover:text-ink" aria-label="Hide legend">×</button>{legend}</div>
        : <button onClick={() => setShowLegend(true)} className="absolute left-2 top-[52px] h-9 rounded-md bg-white px-2.5 text-xs shadow-[0_0_0_1px_#dde3ea]">Legend</button>)}
    </div>
  );
}

export function Legend({ title, items, note }: { title: string; items: [string, string][]; note?: string }) {
  return (
    <div className="text-xs">
      <div className="mb-1.5 font-medium">{title}</div>
      {items.map(([c, l]) => (
        <div key={l} className="flex items-center gap-2 py-px"><span className="inline-block h-3 w-4 shrink-0 rounded-sm" style={{ background: c, boxShadow: "inset 0 0 0 1px rgba(22,32,43,0.12)" }} />{l}</div>
      ))}
      {note && <div className="mt-1.5 text-2xs text-muted">{note}</div>}
    </div>
  );
}

/** Continuous ramp legend. */
export function Ramp({ title, stops, labels, note }: { title: string; stops: string[]; labels: string[]; note?: string }) {
  return (
    <div className="w-48 text-xs">
      <div className="mb-1.5 font-medium">{title}</div>
      <div className="h-2.5 rounded-sm" style={{ background: `linear-gradient(to right, ${stops.join(",")})`, boxShadow: "inset 0 0 0 1px rgba(22,32,43,0.12)" }} />
      <div className="num mt-0.5 flex justify-between text-2xs text-muted">{labels.map((l) => <span key={l}>{l}</span>)}</div>
      {note && <div className="mt-1.5 text-2xs text-muted">{note}</div>}
    </div>
  );
}
