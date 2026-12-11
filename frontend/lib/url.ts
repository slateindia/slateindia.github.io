/** Shareable view state in the query string (static site: no router round trip). */
export function readQuery(): Record<string, string> {
  if (typeof window === "undefined") return {};
  return Object.fromEntries(new URLSearchParams(window.location.search));
}

/** push: add a history entry (a user action), so Back returns to the previous view. */
export function writeQuery(state: Record<string, string | number | undefined | null>, push = false) {
  if (typeof window === "undefined") return;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  const url = window.location.pathname + (s ? "?" + s : "");
  if (push && url !== window.location.pathname + window.location.search) window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}
