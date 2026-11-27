import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { SEV, firstName, initial, personaColor } from "./lib.js";

const P = {
  overview: "M3 3h7v7H3zM14 3h7v4h-7zM14 11h7v10h-7zM3 14h7v7H3z",
  journeys: "M5 4l14 8-14 8z",
  findings: "M4 22V4m0 0h13l-2 4 2 4H4",
  compare: "M9 3H5a2 2 0 00-2 2v14a2 2 0 002 2h4M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M12 2v20",
  agents: "M5 3l14 8-6.5 1.7L9.8 19z",
  personas: "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8",
  play: "M6 4l14 8-14 8z", pause: "M7 4v16M17 4v16",
  check: "M5 12.5l4.5 4.5L19 7.5", x: "M6 6l12 12M18 6L6 18",
  download: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  chevron: "M9 6l6 6-6 6", chevdown: "M6 9l6 6 6-6",
  arrow: "M5 12h14m0 0l-6-6m6 6l-6 6",
  alert: "M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  refresh: "M20 11a8 8 0 10-2.3 5.7M20 4v7h-7",
  back: "M19 12H5m0 0l6-6m-6 6l6 6", fwd: "M5 12h14m0 0l-6-6m6 6l-6 6",
  keyboard: "M3 6h18a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1V7a1 1 0 011-1zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10",
  zoom: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3M11 8v6M8 11h6",
  type: "M4 7V5h16v2M9 19h6M12 5v14",
  contrast: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 3v18",
  target: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z",
  info: "M12 16v-4m0-4h.01M12 21a9 9 0 100-18 9 9 0 000 18z",
  undo: "M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3",
  menu: "M4 6h16M4 12h16M4 18h16",
};
export const Icon = ({ n, size = 16, className = "", sw = 1.75 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d={P[n] || P.info} />
  </svg>
);

export const Logo = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="var(--accent)" />
    <circle cx="15" cy="14.5" r="6" fill="none" stroke="#fff" strokeWidth="2.4" />
    <circle cx="15" cy="14.5" r="2" fill="#fff" />
    <path d="M19.5 19l5 5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const SevBadge = ({ s, className = "" }) => {
  const m = SEV[s] || SEV[1];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${m.bg} ${m.text} ${m.ring} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />{m.label}
    </span>
  );
};

const ST = {
  pending: "bg-slate-100 text-slate-700 ring-slate-200",
  accepted: "bg-ok-bg text-ok ring-green-200",
  rejected: "bg-slate-50 text-slate-500 ring-slate-200",
  false_positive: "bg-amber-50 text-amber-800 ring-amber-200",
};
export const StatusPill = ({ s }) => (
  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${ST[s] || ST.pending}`}>{s === "pending" ? "To review" : s === "false_positive" ? "False positive" : s}</span>
);

export const Avatar = ({ p, size = 28, ring = false }) => (
  <span title={p.name} style={{ width: size, height: size, fontSize: size * 0.42 }}
    className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${personaColor(p.id || p.persona)} ${ring ? "ring-2 ring-white" : ""}`}>
    {initial(firstName(p.name))}
  </span>
);

export const Delta = ({ from, to, good = "down", unit = "", className = "" }) => {
  const d = to - from;
  if (!d) return <span className={`text-xs text-ink-3 ${className}`}>no change</span>;
  const better = good === "down" ? d < 0 : d > 0;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold num ${better ? "text-ok" : "text-sev-crit"} ${className}`}>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d={d > 0 ? "M5 1l4 7H1z" : "M5 9L1 2h8z"} fill="currentColor" /></svg>
      {d > 0 ? "+" : "−"}{Math.abs(d)}{unit}
    </span>
  );
};

export const Ring = ({ value, size = 88, stroke = 9, color, label }) => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${label || "Score"} ${value} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-subtle)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ transition: "stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center"><span className="text-2xl font-semibold num tracking-tight">{value}</span></div>
    </div>
  );
};

export const Segmented = ({ value, onChange, options, label }) => (
  <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-slate-100 p-0.5">
    {options.map((o) => (
      <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
        className={`h-8 rounded-md px-3 text-[13px] font-semibold transition ${value === o.value ? "bg-white text-ink shadow-sm" : "text-ink-3 hover:text-ink"}`}>
        {o.label}
      </button>
    ))}
  </div>
);

export const Chip = ({ active, onClick, children, count }) => (
  <button onClick={onClick} aria-pressed={active}
    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition ${active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-2 hover:bg-surface"}`}>
    {children}{count != null && <span className={`num text-xs ${active ? "text-brand-700" : "text-ink-3"}`}>{count}</span>}
  </button>
);

export const Section = ({ title, hint, action, children, className = "" }) => (
  <section className={`card ${className}`}>
    {(title || action) && (
      <header className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
        <div><h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>{hint && <p className="mt-0.5 text-[13px] text-ink-3">{hint}</p>}</div>
        {action}
      </header>
    )}
    {children}
  </section>
);

export const Empty = ({ icon = "info", title, body, action }) => (
  <div className="card grid place-items-center px-6 py-16 text-center animate-rise">
    <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-500"><Icon n={icon} size={22} /></div>
    <h2 className="text-base font-semibold">{title}</h2>
    <p className="mt-1 max-w-md text-[13px] text-ink-3">{body}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

/* Toasts */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }) {
  const [items, set] = useState([]);
  const id = useRef(0);
  const push = useCallback((msg, tone = "ok") => {
    const k = ++id.current;
    set((a) => [...a, { k, msg, tone }]);
    setTimeout(() => set((a) => a.filter((x) => x.k !== k)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.k} className="animate-rise pointer-events-auto flex items-center gap-2 rounded-lg bg-nav px-4 py-2.5 text-[13px] font-medium text-white shadow-pop">
            <Icon n={t.tone === "err" ? "alert" : "check"} size={15} className={t.tone === "err" ? "text-red-400" : "text-emerald-400"} />{t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useKey(handler, deps) {
  useEffect(() => {
    const h = (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      handler(e);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Crops a full-page screenshot to the interesting centre column so small UI is legible. */
export const PageShot = ({ src, alt, ratio = "4 / 3", zoom = 2 }) => (
  <div className="evidence-shot relative overflow-hidden" style={{ aspectRatio: ratio }}>
    <img src={src} alt={alt} loading="lazy" className="absolute top-0 max-w-none" style={{ width: `${zoom * 100}%`, left: `${-(zoom - 1) * 50}%` }} />
    <span className="evidence-fidelity-hint absolute bottom-2 right-2 z-10 rounded bg-black/75 px-2 py-1 text-[10px] text-white">Full fidelity on hover</span>
  </div>
);
