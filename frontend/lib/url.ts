/** Shareable view state in the query string (static site: no router round trip). */
export function readQuery(): Record<string, string> {
  if (typeof window === "undefined") return {};
  return Object.fromEntries(new URLSearchParams(window.location.search));
}

export function writeQuery(state: Record<string, string | number | undefined | null>) {
  if (typeof window === "undefined") return;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  window.history.replaceState(null, "", window.location.pathname + (s ? "?" + s : ""));
}
