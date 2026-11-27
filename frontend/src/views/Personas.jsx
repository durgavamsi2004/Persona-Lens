import { useMemo, useState } from "react";
import { Avatar, Icon, SevBadge, StatusPill } from "../ui.jsx";
import { firstName, personaRole } from "../lib.js";

const Trait = ({ icon, k, v, detail }) => (
  <div className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2 text-[13px]">
    <span className="grid h-7 w-7 place-items-center rounded-md bg-surface text-ink-3"><Icon n={icon} size={14} /></span>
    <span className="text-ink-3" title={detail} aria-label={detail ? `${k}. ${detail}` : undefined}>{k}</span>
    <span className="font-semibold tabular-nums text-ink-2">{v}</span>
  </div>
);

export default function Personas({ personas, run, openFinding }) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState("all");
  const [mode, setMode] = useState("library");
  const [expanded, setExpanded] = useState({});

  const visiblePersonas = useMemo(() => personas.filter((p) => {
    const haystack = `${p.name} ${personaRole(p.name)} ${p.bio} ${p.goal}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  }), [personas, query]);

  const findingsFor = (p) => (run?.findings || []).filter((finding) => finding.personas?.includes(p.id));
  const criticalCount = (p) => findingsFor(p).filter((finding) => finding.severity === "critical").length;

  return (
    <div className="animate-rise">
      <p className="mb-4 max-w-3xl text-[13px] leading-relaxed text-ink-3">
        {run?.target_url ? <>These personas reviewed <a href={run.target_url} target="_blank" rel="noreferrer" className="font-medium text-brand-700 hover:underline">{run.target_url}</a>{run.crawl && run.target_pages?.length ? ` across ${run.target_pages.length} pages` : ""}. Their concrete abilities drive browser checks; they are not flavour text.</> : "Every persona carries concrete abilities that drive browser checks. The low-vision persona uses a 550 CSS px reflow viewport, needs 7:1 contrast and traverses controls with Tab without activating them."}
      </p>

      <div className="mb-5 flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <span className="sr-only">Search personas</span>
          <Icon n="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search personas"
            className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-ink placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100" />
        </label>
        {run?.status === "done" && (
          <label className="flex items-center gap-2 text-[12px] text-ink-3">
            Findings
            <select value={severity} onChange={(event) => setSeverity(event.target.value)}
              className="h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] font-medium text-ink">
              <option value="all">All severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>
        )}
        <div className="ml-auto inline-flex h-9 items-center rounded-lg border border-line bg-surface p-0.5" aria-label="Persona view">
          <button type="button" aria-pressed={mode === "library"} onClick={() => setMode("library")}
            className={`h-8 rounded-md px-3 text-[12px] font-semibold ${mode === "library" ? "bg-white text-ink shadow-sm" : "text-ink-3"}`}>Library</button>
          <button type="button" aria-pressed={mode === "compare"} onClick={() => setMode("compare")}
            className={`h-8 rounded-md px-3 text-[12px] font-semibold ${mode === "compare" ? "bg-white text-ink shadow-sm" : "text-ink-3"}`}>Compare</button>
        </div>
      </div>

      {mode === "compare" ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line text-ink-3">
                <th className="px-5 py-3 font-semibold">Persona</th>
                <th className="px-4 py-3 font-semibold">Readable</th>
                <th className="px-4 py-3 font-semibold">Tap target</th>
                <th className="px-4 py-3 font-semibold">Contrast</th>
                <th className="px-4 py-3 font-semibold">Reflow</th>
                <th className="px-4 py-3 font-semibold">Keyboard</th>
                {run?.status === "done" && <><th className="px-4 py-3 font-semibold">Coverage</th><th className="px-4 py-3 font-semibold">Findings</th></>}
              </tr>
            </thead>
            <tbody>
              {visiblePersonas.map((p) => {
                const t = p.traits;
                const js = run?.journeys?.filter((j) => j.persona === p.id) || [];
                const done = js.filter((j) => j.completed).length;
                const findings = findingsFor(p);
                return (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><div className="flex items-center gap-2"><Avatar p={p} size={32} /><div><div className="font-semibold">{firstName(p.name)}</div><div className="text-[11px] text-ink-3">{personaRole(p.name)}</div></div></div></td>
                    <td className="px-4 py-3 tabular-nums">{t.font_min}px</td>
                    <td className="px-4 py-3 tabular-nums">{t.target}px</td>
                    <td className="px-4 py-3 tabular-nums">{t.contrast}:1</td>
                    <td className="px-4 py-3 tabular-nums">{Math.max(320, Math.round(1100 / t.zoom))}px</td>
                    <td className="px-4 py-3">{t.keyboard ? "Yes" : "No"}</td>
                    {run?.status === "done" && <><td className="px-4 py-3 tabular-nums">{done}/{js.length}</td><td className="px-4 py-3 tabular-nums">{findings.length}</td></>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visiblePersonas.map((p) => {
          const t = p.traits;
          const js = run?.journeys?.filter((j) => j.persona === p.id) || [];
          const done = js.filter((j) => j.completed).length;
          const findings = findingsFor(p).filter((finding) => severity === "all" || finding.severity === severity);
          const isExpanded = !!expanded[p.id];
          return (
            <article key={p.id} className="card p-5">
              <div className="flex items-center gap-3">
                <Avatar p={p} size={44} />
                <div className="min-w-0"><h3 className="text-[15px] font-semibold leading-tight">{firstName(p.name)}</h3><p className="text-[13px] text-ink-3">{personaRole(p.name)}</p></div>
                {run?.status === "done" && criticalCount(p) > 0 && (
                  <span className="ml-auto rounded-md bg-sev-crit-bg px-2 py-1 text-[11px] font-semibold text-sev-crit">{criticalCount(p)} critical</span>
                )}
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-ink-2">{p.bio}.</p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-3"><span className="font-semibold text-ink-2">Goal</span> {p.goal}</p>
              <div className="my-4 space-y-2 border-t border-line pt-4">
                <Trait icon="type" k="Min. readable text" v={`${t.font_min}px`} />
                <Trait icon="target" k="Min. tap target" v={`${t.target}px`} />
                <Trait icon="contrast" k="Contrast needed" v={`${t.contrast}:1`} />
                <Trait icon="zoom" k="Zoom-equivalent width" v={`${Math.max(320, Math.round(1100 / t.zoom))}px`}
                  detail="Calculated as 1100 CSS px divided by the persona zoom factor, with a 320 px minimum." />
                <Trait icon="keyboard" k="Keyboard-only" v={t.keyboard ? "Yes" : "No"} />
              </div>
              {run?.status === "done" && (
                <div className="mt-4">
                  <div className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-surface py-2.5">
                    <div className="px-3"><div className="text-[11px] text-ink-3">Coverage</div><div className="mt-0.5 font-semibold tabular-nums">{done}/{js.length}</div></div>
                    <div className="px-3"><div className="text-[11px] text-ink-3">{run.target_url ? "Pages" : "Journeys"}</div><div className="mt-0.5 font-semibold tabular-nums">{run.target_url ? (run.target_pages?.length || 1) : js.length}</div></div>
                    <div className="px-3"><div className="text-[11px] text-ink-3">Findings</div><div className="mt-0.5 font-semibold tabular-nums">{findingsFor(p).length}</div></div>
                  </div>
                  <section className="mt-4 border-t border-line pt-4" aria-label={`${firstName(p.name)} findings`}>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h4 className="text-[13px] font-semibold">Findings</h4>
                      {findings.length > 2 && (
                        <button type="button" onClick={() => setExpanded((current) => ({ ...current, [p.id]: !isExpanded }))}
                          className="text-[12px] font-semibold text-brand-700 hover:underline">
                          {isExpanded ? "Show less" : `Show ${findings.length - 2} more`}
                        </button>
                      )}
                    </div>
                    {findings.length ? (
                      <ul className="space-y-3">
                        {(isExpanded ? findings : findings.slice(0, 2)).map((finding) => {
                          const evidence = finding.evidence || {};
                          return (
                            <li key={finding.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                              <button type="button" onClick={() => openFinding?.(finding.id)} className="group w-full text-left" aria-label={`Open finding ${finding.title}`}>
                              <div className="flex items-start gap-2">
                                <SevBadge s={finding.severity} />
                                <h5 className="min-w-0 flex-1 text-[12px] font-semibold leading-snug group-hover:text-brand-700">{finding.title}</h5>
                                <StatusPill s={finding.status || "pending"} />
                              </div>
                              {finding.page_url && <span className="mt-1 block break-all text-[11px] text-brand-700">{finding.page_url}</span>}
                              <p className="mt-2 text-[12px] leading-relaxed text-ink-2">{finding.why}</p>
                              </button>
                              {isExpanded && (
                                <>
                                  <div className="mt-2 text-[12px] leading-relaxed text-ink-2">
                                    <span className="font-semibold">Observed:</span> {evidence.observed || evidence.items?.[0]?.observed || "No direct measurement recorded."}
                                    {evidence.expected && <span> <span className="font-semibold">Expected:</span> {evidence.expected}</span>}
                                  </div>
                                  <p className="mt-2 text-[12px] leading-relaxed"><span className="font-semibold">Suggested fix:</span> {finding.fix}</p>
                                  {finding.acceptance_criteria && <p className="mt-1 text-[11px] leading-relaxed text-ink-3"><span className="font-semibold">Verify:</span> {finding.acceptance_criteria}</p>}
                                </>
                              )}
                              <p className="mt-2 text-[11px] text-ink-3">
                                {finding.confidence != null && `${Math.round(finding.confidence * 100)}% confidence`}
                                {finding.suggested_owner && ` · ${finding.suggested_owner}`}
                                {finding.estimated_effort && ` · ${finding.estimated_effort} effort`}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    ) : <p className="text-[12px] leading-relaxed text-ink-3">No findings were linked to this persona in the selected run.</p>}
                  </section>
                </div>
              )}
            </article>
          );
        })}
      </div>
      )}
      {visiblePersonas.length === 0 && (
        <div className="card px-6 py-12 text-center">
          <p className="text-[14px] font-semibold">No personas found</p>
          <p className="mt-1 text-[13px] text-ink-3">Try a different name or role</p>
        </div>
      )}
    </div>
  );
}
