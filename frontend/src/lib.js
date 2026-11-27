export const api = async (u, o) => {
  const r = await fetch(u, o);
  if (!r.ok) {
    const body = await r.json().catch(() => null);
    throw new Error(body?.detail || `${r.status} ${r.statusText}`);
  }
  return r.json();
};
export const post = (u, body, method = "POST") =>
  api(u, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const SEV = {
  4: { label: "Critical", text: "text-sev-crit", bg: "bg-red-50", ring: "ring-red-200", dot: "bg-red-600", bar: "#d92d20" },
  3: { label: "High", text: "text-sev-high", bg: "bg-orange-50", ring: "ring-orange-200", dot: "bg-orange-500", bar: "#f79009" },
  2: { label: "Medium", text: "text-sev-med", bg: "bg-amber-50", ring: "ring-amber-200", dot: "bg-amber-400", bar: "#fec84b" },
  1: { label: "Low", text: "text-sev-low", bg: "bg-slate-100", ring: "ring-slate-200", dot: "bg-slate-400", bar: "#98a2b3" },
};
export const SEV_WEIGHT = { 1: 1, 2: 3, 3: 6, 4: 10 };

export const JOURNEYS = {
  signup: { label: "Sign-up", blurb: "Create an account" },
  checkout: { label: "Checkout", blurb: "Pay for an order" },
  contact: { label: "Contact form", blurb: "Send a message" },
};
export const JOURNEY_ORDER = ["signup", "checkout", "contact"];

export const TYPES = {
  "a11y-labels": "Form labels",
  legibility: "Legibility",
  contrast: "Colour contrast",
  semantics: "Semantics",
  "target-size": "Target size",
  jargon: "Plain language",
  "too-many-steps": "Form length",
  "unclear-error": "Error messages",
  "keyboard-trap": "Keyboard access",
  "image-alt": "Image alternatives",
  "missing-title": "Page title",
  "missing-language": "Page language",
  "keyboard-order": "Keyboard order",
};
export const typeLabel = (t) => TYPES[t] || t;

const PCOL = {
  first_time: "bg-indigo-100 text-indigo-700",
  elderly: "bg-amber-100 text-amber-800",
  low_vision: "bg-emerald-100 text-emerald-800",
  non_native: "bg-sky-100 text-sky-800",
  power: "bg-fuchsia-100 text-fuchsia-800",
};
export const personaColor = (id) => PCOL[id] || "bg-slate-100 text-slate-700";
export const firstName = (n = "") => n.split(",")[0];
export const personaRole = (n = "") => n.split(",").slice(1).join(",").trim();
export const initial = (n = "") => n.trim().charAt(0).toUpperCase();

export const fmtTime = (t) =>
  t ? new Date(t * 1000).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);

export const normalizeAuditUrl = (value) => {
  try {
    const url = new URL(value);
    url.hostname = url.hostname.replace(/^www\./i, "");
    url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return url.toString();
  } catch {
    return value;
  }
};

/** Experience score: 100 minus the severity-weighted penalty, relative to the worst case for this suite
 *  (every check failing at Critical across all three journeys). */
export function metrics(run) {
  if (!run || run.status !== "done") return null;
  const f = run.findings, j = run.journeys;
  const completed = j.filter((x) => x.completed).length;
  const checksPerPage = run.target_url ? 11 : 9;
  const pageCount = run.target_url
    ? Math.max(1, new Set(run.target_pages?.length ? run.target_pages : j.map((x) => x.target_url).filter(Boolean)).size)
    : Math.max(1, new Set(j.map((x) => x.journey)).size);
  const worst = checksPerPage * pageCount * SEV_WEIGHT[4];
  const penalty = f.reduce((a, x) => a + (x.status === "false_positive" ? 0 : SEV_WEIGHT[x.severity]), 0);
  const bySev = { 4: 0, 3: 0, 2: 0, 1: 0 };
  f.filter((x) => x.status !== "false_positive").forEach((x) => (bySev[x.severity] += 1));
  return {
    completed, sessions: j.length, completion: pct(completed, j.length),
    score: Math.max(0, Math.round(100 * (1 - penalty / worst))),
    total: f.filter((x) => x.status !== "false_positive").length, bySev,
    accepted: f.filter((x) => x.status === "accepted").length,
    rejected: f.filter((x) => x.status === "rejected").length,
    falsePositive: f.filter((x) => x.status === "false_positive").length,
    pending: f.filter((x) => x.status === "pending").length,
  };
}

export const scoreTone = (s) => (s >= 85 ? "var(--out-complete)" : s >= 60 ? "var(--sev-medium)" : "var(--sev-critical)");
