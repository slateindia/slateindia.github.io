import { dataUrl, route } from "./engine";

/** If NEXT_PUBLIC_API is set, calls go to the FastAPI backend; otherwise (static deployment) to the in-browser engine. */
export const API = process.env.NEXT_PUBLIC_API ?? "";
const STATIC = !API;

// The engine runs in a Web Worker; requests are matched to replies by id. Falls back to the main thread without Worker support.
let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
function engine(path: string, q: Record<string, string>, body?: unknown): Promise<any> {
  if (typeof window === "undefined" || typeof Worker === "undefined") return route(path, q, body);
  if (!worker) {
    worker = new Worker(new URL("./engine.worker.ts", import.meta.url));
    worker.onmessage = (e: MessageEvent) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      e.data.ok ? p.resolve(e.data.result) : p.reject(new Error(e.data.error));
    };
    worker.onerror = (e) => { pending.forEach((p) => p.reject(new Error(e.message || "The computation failed"))); pending.clear(); };
  }
  return new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); worker!.postMessage({ id, path, q, body }); });
}

export async function get<T = any>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const p = Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  if (STATIC) return engine(path, p) as Promise<T>;
  const r = await fetch(API + path + (params ? "?" + new URLSearchParams(p).toString() : ""));
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.detail ?? `Request failed (${r.status})`);
  return body as T;
}

export async function post<T = any>(path: string, data: unknown): Promise<T> {
  if (STATIC) return engine(path, {}, data) as Promise<T>;
  const r = await fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Invalid input");
  return body as T;
}

export const suscPng = (model: string, mode: string) => (STATIC ? dataUrl(`susc/png/${model}_${mode}.png`) : `${API}/api/susceptibility/map.png?model=${model}&mode=${mode}`);
export const statesUrl = () => (STATIC ? dataUrl("states.geojson") : `${API}/api/boundaries/states`);
export const downloadUrl = (path: string) => (STATIC ? dataUrl(`downloads/${path}`) : `${API}/api/download/${path}`);

export const fmt = (v: any, d = 3) =>
  v === null || v === undefined || Number.isNaN(v) ? "n/a" : typeof v === "number" ? v.toFixed(d) : String(v);

export const INDIA_BOUNDS: [[number, number], [number, number]] = [[67.5, 6.5], [98.0, 37.6]];

// Map palettes. Sequential and colour-blind safe; deliberately not red/amber/green, because classes express
// higher or lower model-based priority, not danger or safety. SUSC matches the server-rendered PNG ramp.
export const SUSC_COLORS = ["#f4ecdc", "#e3c690", "#c9904f", "#9a5a2b", "#5c2e13"];           // sand to umber
export const SCORE_STOPS: [number, string][] = [[0, "#eef2f6"], [0.05, "#cfdbe7"], [0.2, "#8fabc6"], [0.5, "#3f6f9d"]];  // model score
export const ALERT_COLOR = "#0f2b4c";
export const RAIN_STOPS: [number, string][] = [[0, "#f2f7f6"], [5, "#cfe5e1"], [25, "#86c2b8"], [75, "#2f8f83"], [150, "#0b4f48"]];
export const CAT_COLORS: Record<number, string> = { 1: "#e9edf1", 2: "#b7c8d8", 3: "#5f89ad", 4: "#173f6b" };
export const SERIES = { ink: "#16202b", accent: "#173f6b", mid: "#5f89ad", light: "#b7c8d8", teal: "#2f8f83", umber: "#9a5a2b", grey: "#8792a0" };
