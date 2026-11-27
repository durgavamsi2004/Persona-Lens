import { useEffect, useMemo, useState } from "react";
import { Avatar, Chip, Empty, Icon, PageShot, SevBadge, StatusPill, useKey } from "../ui.jsx";
import { JOURNEYS, JOURNEY_ORDER, SEV, firstName, typeLabel } from "../lib.js";

const pOf = (run, id) => {
  const j = run.journeys.find((x) => x.persona === id);
  return { id, name: j?.name || id };
};

export function Drawer({ run, list, selId, setSel, review }) {
  const i = list.findIndex((f) => f.id === selId);
  const f = list[i] ?? run.findings.find((x) => x.id === selId);
  useKey((e) => {
    if (e.key === "Escape") setSel(null);
    else if (e.key === "j" && list[i + 1]) setSel(list[i + 1].id);
    else if (e.key === "k" && list[i - 1]) setSel(list[i - 1].id);
    else if (e.key === "a" && f) review(f, "accepted");
    else if (e.key === "r" && f) review(f, "rejected");
  }, [i, list, f]);
  useEffect(() => { document.getElementById("drawer-close")?.focus(); }, [selId]);
  if (!f) return null;
  const acceptNext = async () => { await review(f, "accepted"); if (list[i + 1]) setSel(list[i + 1].id); };
  const pageUrl = f.page_url || run.target_url;
  const pagePath = pageUrl ? new URL(pageUrl).pathname || "/" : "";

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px]" onClick={() => setSel(null)} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-label={f.title}
        className="animate-slide absolute right-0 top-0 flex h-full w-full max-w-[560px] flex-col bg-white shadow-pop">
        <header className="flex items-start gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <SevBadge s={f.severity} /><StatusPill s={f.status} />
              <span className="text-xs text-ink-3">{JOURNEYS[f.journey]?.label || f.journey}{pagePath ? ` · ${pagePath}` : ""} · {typeLabel(f.type)}</span>
            </div>
            <h2 className="text-[17px] font-semibold leading-snug tracking-tight">{f.title}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button className="btn-ghost h-8 w-8 !px-0" aria-label="Previous finding (k)" disabled={i <= 0} onClick={() => setSel(list[i - 1].id)}><Icon n="chevdown" size={15} className="rotate-180" /></button>
            <button className="btn-ghost h-8 w-8 !px-0" aria-label="Next finding (j)" disabled={i < 0 || i >= list.length - 1} onClick={() => setSel(list[i + 1].id)}><Icon n="chevdown" size={15} /></button>
            <button id="drawer-close" className="btn-ghost h-8 w-8 !px-0" aria-label="Close (Esc)" onClick={() => setSel(null)}><Icon n="x" size={15} /></button>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {pageUrl && <a href={pageUrl} target="_blank" rel="noreferrer" className="block truncate text-[12px] font-medium text-brand-700 hover:underline">{pageUrl}</a>}
          <a href={f.shot} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border border-line bg-slate-100 p-3">
            <div className="overflow-hidden rounded-lg border border-slate-300/70 bg-white">
              <PageShot src={f.shot} alt={`Evidence for ${f.title}`} ratio="4 / 3" zoom={2} />
            </div>
            <span className="mt-2 flex items-center justify-between text-xs text-ink-3">Screenshot evidence<span className="inline-flex items-center gap-1 opacity-0 transition group-hover:opacity-100">Open full size<Icon n="external" size={12} /></span></span>
          </a>

          <div><div className="label mb-1.5">Why it matters</div><p className="text-[14px] leading-relaxed text-ink-2">{f.why}</p></div>

          {f.evidence && <section className="rounded-xl border border-line bg-surface p-4">
            <h3 className="mb-2 text-[13px] font-semibold">Observed evidence</h3>
            {f.evidence.observed && <p className="text-[13px] leading-relaxed text-ink-2">{f.evidence.observed}</p>}
            {f.evidence.expected && <p className="mt-2 text-[13px] leading-relaxed text-ink-2"><span className="font-semibold">Expected:</span> {f.evidence.expected}</p>}
            {!!f.evidence.items?.length && <ul className="mt-3 space-y-2 border-t border-line pt-3">
              {f.evidence.items.map((item, index) => <li key={`${item.selector}-${index}`} className="text-[12px] leading-relaxed text-ink-2">
                {item.selector && <code className="block break-all text-[11px] text-ink-3">{item.selector}</code>}
                <span>{item.observed}</span>{item.expected && <span> · Expected: {item.expected}</span>}
                {(item.foreground || item.background) && <span className="block text-ink-3">Foreground {item.foreground || "—"} · Background {item.background || "—"}</span>}
              </li>)}
            </ul>}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-[11px] text-ink-3">
              {f.wcag_criterion && <span>{f.wcag_criterion}</span>}
              {f.confidence != null && <span>Evidence confidence {Math.round(f.confidence * 100)}%</span>}
            </div>
          </section>}

          <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-700"><Icon n="spark" size={13} />Recommended fix</div>
            <p className="text-[14px] leading-relaxed text-ink">{f.fix}</p>
          </div>

          {(f.suggested_owner || f.estimated_effort || f.acceptance_criteria) && <section className="rounded-xl border border-line p-4">
            <h3 className="mb-2 text-[13px] font-semibold">Implementation brief</h3>
            <dl className="grid grid-cols-2 gap-3 text-[12px]">
              {f.suggested_owner && <div><dt className="text-ink-3">Suggested owner</dt><dd className="mt-0.5 font-medium text-ink-2">{f.suggested_owner}</dd></div>}
              {f.estimated_effort && <div><dt className="text-ink-3">Estimated effort</dt><dd className="mt-0.5 font-medium text-ink-2">{f.estimated_effort}</dd></div>}
              {f.acceptance_criteria && <div className="col-span-2"><dt className="text-ink-3">Done when</dt><dd className="mt-0.5 leading-relaxed text-ink-2">{f.acceptance_criteria}</dd></div>}
            </dl>
          </section>}

          <div>
            <div className="label mb-2">In their words</div>
            <ul className="space-y-2.5">
              {f.personas.map((pid, k) => (
                <li key={pid} className="flex gap-3">
                  <Avatar p={pOf(run, pid)} size={30} />
                  <div className="rounded-xl rounded-tl-sm bg-surface px-3.5 py-2.5">
                    <div className="text-xs font-semibold text-ink-2">{firstName(pOf(run, pid).name)}</div>
                    <p className="text-[13px] leading-relaxed text-ink-2">{f.voices[k]}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-ink-3">Keyboard: <kbd className="rounded border border-line px-1">a</kbd> accept · <kbd className="rounded border border-line px-1">r</kbd> reject · <kbd className="rounded border border-line px-1">j</kbd> <kbd className="rounded border border-line px-1">k</kbd> next / previous · <kbd className="rounded border border-line px-1">Esc</kbd> close</p>
        </div>

        <footer className="flex items-center gap-2 border-t border-line bg-white px-6 py-3.5">
          <button className="btn-ghost" onClick={() => review(f, f.status === "pending" ? "rejected" : "pending")}>
            {f.status === "pending" ? <><Icon n="x" size={14} />Reject</> : <><Icon n="undo" size={14} />Reset</>}
          </button>
          <button className="btn-ghost" onClick={() => review(f, f.status === "false_positive" ? "pending" : "false_positive")} disabled={f.status === "false_positive"}>
            {f.status === "false_positive" ? "False positive" : "Mark false positive"}
          </button>
          <span className="grow" />
          <button className="btn-ghost" onClick={() => review(f, "accepted")} disabled={f.status === "accepted"}><Icon n="check" size={14} />Accept</button>
          <button className="btn-primary whitespace-nowrap" onClick={acceptNext}>Accept &amp; next<Icon n="arrow" size={14} /></button>
        </footer>
      </aside>
    </div>
  );
}

export default function Findings({ run, setSel, bulkAccept, exportCsv }) {
  const [q, setQ] = useState("");
  const [sev, setSev] = useState(0);
  const [jr, setJr] = useState("all");
  const [st, setSt] = useState("all");
  useEffect(() => { setQ(""); setSev(0); setJr("all"); setSt("all"); }, [run.id]);
  const journeyKeys = run.target_url ? ["website"] : JOURNEY_ORDER;
  const journeyLabel = (key) => JOURNEYS[key]?.label || (key === "website" ? "Website page" : key);
  const list = useMemo(() => run.findings.filter((f) =>
    (!sev || f.severity === sev) && (jr === "all" || f.journey === jr) && (st === "all" || f.status === st) &&
    (!q || [f.title, f.why, f.page_url, f.evidence?.observed, typeLabel(f.type)].join(" ").toLowerCase().includes(q.toLowerCase()))), [run.findings, q, sev, jr, st]);
  const cnt = (s) => run.findings.filter((f) => f.severity === s).length;
  const accepted = run.findings.filter((f) => f.status === "accepted").length;
  const falsePositives = run.findings.filter((f) => f.status === "false_positive").length;

  if (run.findings.length === 0) return <Empty icon="check" title="No findings" body={run.target_url ? run.crawl ? "No UX issues were identified across the scanned pages." : "No UX issues were identified on this application page." : "Every persona completed every journey without friction. Nothing to triage."} />;

  return (
    <div className="space-y-4 animate-rise">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search findings</span>
          <Icon n="search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search findings"
            className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Severity">
          <Chip active={!sev} onClick={() => setSev(0)}>All</Chip>
          {[4, 3, 2, 1].filter(cnt).map((s) => <Chip key={s} active={sev === s} onClick={() => setSev(sev === s ? 0 : s)} count={cnt(s)}>{SEV[s].label}</Chip>)}
        </div>
        <label className="text-[13px]"><span className="sr-only">{run.target_url ? "Page check" : "Journey"}</span>
          <select value={jr} onChange={(e) => setJr(e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] font-medium">
            <option value="all">{run.target_url ? "All page checks" : "All journeys"}</option>{journeyKeys.map((j) => <option key={j} value={j}>{journeyLabel(j)}</option>)}
          </select></label>
        <label className="text-[13px]"><span className="sr-only">Status</span>
          <select value={st} onChange={(e) => setSt(e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] font-medium">
            <option value="all">Any status</option><option value="pending">To review</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="false_positive">False positive</option>
          </select></label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-3"><span className="font-semibold text-ink num">{list.length}</span> of {run.findings.length} findings · <span className="num">{accepted}</span> accepted · <span className="num">{falsePositives}</span> false positives</p>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={bulkAccept}><Icon n="check" size={14} />Accept all Critical &amp; High</button>
          <button className="btn-primary" onClick={() => exportCsv(true)}><Icon n="download" size={14} />Export accepted to Jira</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="hidden grid-cols-[96px_1fr_150px_120px_104px_20px] gap-4 border-b border-line bg-surface px-5 py-2.5 md:grid">
          {[ "Severity", "Finding", run.target_url ? "Page" : "Journey", "Personas", "Status", "" ].map((h) => <span key={h} className="label">{h}</span>)}
        </div>
        {list.length === 0 && <p className="px-5 py-12 text-center text-[13px] text-ink-3">No findings match these filters.</p>}
        <ul className="divide-y divide-line">
          {list.map((f) => (
            <li key={f.id}>
              <button onClick={() => setSel(f.id)} className={`grid w-full items-center gap-x-4 gap-y-1.5 px-5 py-3.5 text-left transition hover:bg-surface md:grid-cols-[96px_1fr_150px_120px_104px_20px] ${["rejected", "false_positive"].includes(f.status) ? "opacity-55" : ""}`}>
                <span><SevBadge s={f.severity} /></span>
                <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{f.title}</span><span className="block truncate text-xs text-ink-3">{typeLabel(f.type)}</span></span>
                <span className="truncate text-[13px] text-ink-2" title={f.page_url || journeyLabel(f.journey)}>{run.target_url ? new URL(f.page_url || run.target_url).pathname || "/" : journeyLabel(f.journey)}</span>
                <span className="flex -space-x-1.5">{f.personas.slice(0, 5).map((p) => <Avatar key={p} p={pOf(run, p)} size={24} ring />)}</span>
                <span><StatusPill s={f.status} /></span>
                <Icon n="chevron" size={16} className="hidden text-ink-3 md:block" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
