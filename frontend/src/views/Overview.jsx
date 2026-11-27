import { useEffect, useState } from "react";
import { Avatar, Delta, Empty, Icon, Ring, SevBadge, Section, StatusPill } from "../ui.jsx";
import { JOURNEYS, JOURNEY_ORDER, SEV, SEV_WEIGHT, firstName, metrics, normalizeAuditUrl, personaRole, scoreTone, typeLabel } from "../lib.js";

export function Outcome({ j, onClick }) {
  if (!j) return <div className="h-[58px] rounded-lg bg-surface" />;
  const fr = j.steps.filter((s) => s.friction).length;
  const tone = !j.completed ? "bad" : fr ? "warn" : "ok";
  const T = {
    ok: "outcome-complete",
    warn: "outcome-friction",
    bad: "outcome-abandon",
  }[tone];
  const label = !j.completed ? "Abandoned" : fr ? "Completed with friction" : "Completed";
  const icon = !j.completed ? "x" : fr ? "alert" : "check";
  return (
    <button onClick={onClick} title="Open this session in the replay"
      className={`group w-full rounded-lg border px-3 py-2 text-left transition hover:shadow-card hover:brightness-[.98] ${T}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold"><Icon n={icon} size={13} />{label}</span>
        <Icon n="chevron" size={14} className="opacity-0 transition group-hover:opacity-70" />
      </div>
      <div className="mt-1.5 flex gap-1" aria-label={`${j.steps.length} steps, ${fr} with friction`}>
        {j.steps.map((s, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${!j.completed && i === j.steps.length - 1 ? "outcome-step bg-red-500" : s.friction ? "outcome-step bg-sky-500" : "bg-green-500/70"}`} />
        ))}
      </div>
    </button>
  );
}

function Steps({ steps }) {
  return (
    <ol className="grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.k} className={`flex flex-col gap-2 p-4 ${s.current ? "bg-brand-50/60" : "bg-white"}`}>
          <div className="flex items-center gap-2">
            <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${s.done ? "bg-ok text-white" : s.current ? "bg-brand-500 text-white" : "bg-slate-100 text-ink-3"}`}>
              {s.done ? <Icon n="check" size={13} sw={2.5} /> : i + 1}
            </span>
            <span className="text-[13px] font-semibold">{s.k}</span>
          </div>
          <p className="text-[13px] text-ink-3">{s.d}</p>
          {s.current && s.cta && (
            <button onClick={s.cta.fn} className="btn-primary mt-auto self-start">{s.cta.label}<Icon n="arrow" size={14} /></button>
          )}
        </li>
      ))}
    </ol>
  );
}

function Kpi({ label, children, foot }) {
  return (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className="mt-2">{children}</div>
      {foot && <div className="mt-2 text-[13px] text-ink-3">{foot}</div>}
    </div>
  );
}

function scoreHistory(run, runs) {
  const cutoff = Date.now() / 1000 - 30 * 24 * 60 * 60;
  const matching = runs.filter((item) => item.status === "done" && (
    run.target_url
      ? item.target_url && normalizeAuditUrl(item.target_url) === normalizeAuditUrl(run.target_url)
      : !item.target_url && item.version === run.version
  ));
  if (run.created >= cutoff && !matching.some((item) => item.id === run.id)) matching.push(run);
  return matching.filter((item) => item.created >= cutoff)
    .sort((a, b) => a.created - b.created)
    .slice(-7)
    .map((item) => ({ id: item.id, created: item.created, score: metrics(item)?.score ?? 0 }));
}

function ScoreTrend({ run, history, previousRun }) {
  const priorHistory = history.filter((item) => item.id !== run.id && item.created < run.created).slice(-1)[0];
  const previous = priorHistory || (previousRun ? { score: metrics(previousRun)?.score } : null);
  const trendAvailable = history.length >= 2;
  if (!trendAvailable && !previous) {
    return <span>{history.length ? "One comparable audit · trend needs another run" : "No comparable audit in the last 30 days"}</span>;
  }
  if (!trendAvailable) {
    return <span className="flex items-center gap-1.5">
      <Delta from={previous.score} to={metrics(run).score} good="up" />
      {priorHistory ? "vs previous run" : "vs baseline"}
    </span>;
  }
  const scores = history.map((item) => item.score);
  const min = Math.min(...scores), max = Math.max(...scores);
  const points = history.map((item, index) => {
    const x = (100 * index) / (history.length - 1);
    const y = 24 - (max === min ? 12 : (12 * (item.score - min)) / (max - min));
    return `${x},${y}`;
  }).join(" ");
  return (
    <span className="flex items-center gap-2">
      {previous && <><Delta from={previous.score} to={metrics(run).score} good="up" />{priorHistory ? "vs previous run" : "vs baseline"}</>}
      <svg viewBox="0 0 100 24" className="h-6 w-20" role="img"
        aria-label={`Experience score trend across ${history.length} comparable audits in the last 30 days`}>
        <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className="sr-only">Last 30 days</span>
    </span>
  );
}

function SeverityFunnel({ findings, openFinding }) {
  const scored = findings.filter((finding) => finding.status !== "false_positive");
  const totals = [4, 3, 2, 1].map((severity) => {
    const items = scored.filter((finding) => finding.severity === severity);
    return {
      severity,
      count: items.length,
      accepted: items.filter((finding) => finding.status === "accepted").length,
      rejected: items.filter((finding) => finding.status === "rejected").length,
      pending: items.filter((finding) => finding.status === "pending").length,
    };
  });
  const max = Math.max(1, ...totals.map((item) => item.count));
  return (
    <Section title="Severity and review status" hint="Severity is the issue; the segments show review state.">
      <div className="space-y-3 px-5 pb-5">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-3" aria-label="Review status legend">
          <Lg c="bg-ok">Accepted</Lg><Lg c="bg-slate-400">Rejected</Lg><Lg c="bg-brand-500">To review</Lg>
        </div>
        <ul className="space-y-3">
          {totals.map((item) => (
            <li key={item.severity} className="grid grid-cols-[64px_1fr_28px] items-center gap-3">
              <span className="text-[12px] font-medium">{SEV[item.severity].label}</span>
              <button type="button" className="flex h-3 overflow-hidden rounded-full bg-slate-100 text-left focus-visible:outline"
                disabled={!item.count} title={`Review ${SEV[item.severity].label} findings`}
                aria-label={`${SEV[item.severity].label}: ${item.accepted} accepted, ${item.rejected} rejected, ${item.pending} to review`}
                onClick={() => {
                  const lead = scored.find((finding) => finding.severity === item.severity);
                  if (lead) openFinding(lead.id);
                }}>
                <span className="bg-ok" style={{ width: `${100 * item.accepted / max}%` }} />
                <span className="bg-slate-400" style={{ width: `${100 * item.rejected / max}%` }} />
                <span className="bg-brand-500" style={{ width: `${100 * item.pending / max}%` }} />
              </button>
              <span className="text-right text-[12px] font-semibold num">{item.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function PersonaRisk({ personas, findings, openFinding }) {
  const ranked = personas.map((persona) => {
    const relevant = findings.filter((finding) =>
      finding.status !== "false_positive" && finding.personas.includes(persona.id));
    return {
      persona,
      findings: relevant,
      risk: relevant.reduce((sum, finding) => sum + (SEV_WEIGHT[finding.severity] || 0), 0),
    };
  });
  const maximum = Math.max(1, ...ranked.map((item) => item.risk));
  const cx = 120, cy = 92, radius = 68;
  const point = (index, scale) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(1, ranked.length);
    return `${cx + Math.cos(angle) * radius * scale},${cy + Math.sin(angle) * radius * scale}`;
  };
  const shape = ranked.map((item, index) => point(index, item.risk / maximum)).join(" ");

  return (
    <Section title="Risk by persona" hint="Sum of severity weights for findings linked to each persona.">
      {ranked.length ? (
        <div className="grid items-center gap-2 px-4 pb-4 sm:grid-cols-[minmax(160px,.9fr)_minmax(150px,1.1fr)]">
          <svg viewBox="0 0 240 184" className="mx-auto w-full max-w-[240px]" role="img"
            aria-label={`Persona risk radar: ${ranked.map((item) => `${firstName(item.persona.name)} ${item.risk}`).join(", ")}`}>
            {[.25, .5, .75, 1].map((scale) => (
              <polygon key={scale} points={ranked.map((_, index) => point(index, scale)).join(" ")}
                fill="none" stroke="var(--border-subtle)" strokeWidth="1" />
            ))}
            {ranked.map((_, index) => <line key={`axis-${index}`} x1={cx} y1={cy} x2={point(index, 1).split(",")[0]} y2={point(index, 1).split(",")[1]} stroke="var(--border-subtle)" />)}
            {ranked.some((item) => item.risk > 0) && <polygon points={shape} fill="var(--accent)" fillOpacity=".2" stroke="var(--accent)" strokeWidth="2" />}
            {ranked.map((item, index) => {
              const [x, y] = point(index, item.risk / maximum).split(",");
              return item.risk > 0 ? <circle key={`point-${item.persona.id}`} cx={x} cy={y} r="3" fill="var(--accent)" /> : null;
            })}
          </svg>
          <ul className="space-y-1.5">
            {[...ranked].sort((a, b) => b.risk - a.risk).map((item) => {
              const lead = item.findings[0];
              return (
                <li key={item.persona.id}>
                  <button disabled={!lead} onClick={() => lead && openFinding(lead.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left transition-colors enabled:hover:bg-surface disabled:cursor-default">
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{firstName(item.persona.name)}</span>
                    <span className="text-[11px] text-ink-3">{item.findings.length} findings</span>
                    <span className="w-7 text-right text-[12px] font-semibold num">{item.risk}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : <p className="px-5 pb-5 text-[13px] text-ink-3">Persona-linked findings are not available for this run.</p>}
    </Section>
  );
}

function CategoryHeatmap({ run, openFinding }) {
  const columns = run.target_url
    ? (run.target_pages?.length
      ? run.target_pages
      : [...new Set(run.journeys.map((journey) => journey.target_url).filter(Boolean))]).map((url, index) => {
        let label = `Page ${index + 1}`;
        try {
          const parsed = new URL(url);
          label = `${parsed.hostname}${parsed.pathname === "/" ? "" : parsed.pathname}`;
        } catch { /* Keep the page index when the stored URL is malformed. */ }
        return { key: normalizeAuditUrl(url), label, title: url };
      })
    : JOURNEY_ORDER.map((journey) => ({ key: journey, label: JOURNEYS[journey].label }));
  const scored = run.findings.filter((finding) => finding.status !== "false_positive");
  const categories = [...new Set(scored.map((finding) => finding.type))]
    .map((type) => ({
      type,
      weight: scored.filter((finding) => finding.type === type)
        .reduce((sum, finding) => sum + (SEV_WEIGHT[finding.severity] || 0), 0),
    }))
    .sort((a, b) => b.weight - a.weight);
  const cells = categories.map(({ type }) => columns.map((column) => {
    const findings = scored.filter((finding) => finding.type === type && (
      run.target_url
        ? (finding.page_url && normalizeAuditUrl(finding.page_url) === column.key) ||
          (!finding.page_url && columns.length === 1)
        : finding.journey === column.key
    ));
    return {
      findings,
      count: findings.length,
      weight: findings.reduce((sum, finding) => sum + (SEV_WEIGHT[finding.severity] || 0), 0),
    };
  }));
  const maxWeight = Math.max(1, ...cells.flat().map((cell) => cell.weight));

  return (
    <Section title="Category heatmap" hint="Cell tint reflects severity-weighted agent findings. Select a non-empty cell to inspect the recorded evidence.">
      {categories.length && columns.length ? (
        <div className="overflow-x-auto px-5 pb-5">
          <table className="w-full min-w-[620px] border-separate border-spacing-1 text-left">
            <caption className="sr-only">Finding categories by {run.target_url ? "page" : "journey"}, showing counts and severity weights</caption>
            <thead>
              <tr>
                <th scope="col" className="w-40 pb-1 text-[11px] font-medium text-ink-3">Category</th>
                {columns.map((column) => <th scope="col" key={column.key} title={column.title} className="min-w-24 max-w-48 truncate px-2 pb-1 text-[11px] font-medium text-ink-3">{column.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {categories.map(({ type }, rowIndex) => (
                <tr key={type}>
                  <th scope="row" className="max-w-40 truncate py-1 pr-2 text-[12px] font-medium">{typeLabel(type)}</th>
                  {cells[rowIndex].map((cell, columnIndex) => (
                    <td key={columns[columnIndex].key} className="p-0">
                      {cell.count ? (
                        <button type="button" className="heat-cell h-10 w-full rounded-md border border-line text-[12px] font-semibold num transition-colors"
                          style={{ "--heat-intensity": Math.max(.04, .5 * cell.weight / maxWeight) }}
                          title={`${cell.count} finding${cell.count === 1 ? "" : "s"} · severity weight ${cell.weight}`}
                          aria-label={`${typeLabel(type)}, ${columns[columnIndex].label}: ${cell.count} finding${cell.count === 1 ? "" : "s"}, severity weight ${cell.weight}`}
                          onClick={() => openFinding(cell.findings[0].id)}>
                          {cell.count}<span className="ml-1 text-[10px] font-normal text-ink-3">· {cell.weight}</span>
                        </button>
                      ) : <span className="grid h-10 place-items-center rounded-md text-[11px] text-ink-3" aria-label="No findings">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-ink-3">Severity weights: Low 1 · Medium 3 · High 6 · Critical 10. False positives are excluded.</p>
        </div>
      ) : <p className="px-5 pb-5 text-[13px] text-ok">No scored findings to map for this run.</p>}
    </Section>
  );
}

function findingPriority(finding) {
  return (SEV_WEIGHT[finding.severity] || 1) * Math.max(1, finding.personas?.length || 1);
}

function AIHeatmap({ run, openFinding }) {
  const urls = run.target_pages?.length
    ? run.target_pages
    : [...new Set([run.target_url, ...run.findings.map((finding) => finding.page_url)].filter(Boolean))];
  const pages = urls.map((url, index) => {
    let label = `Page ${index + 1}`;
    try {
      const parsed = new URL(url);
      label = `${parsed.hostname}${parsed.pathname === "/" ? "" : parsed.pathname}`;
    } catch { /* Keep the page index when the stored URL is malformed. */ }
    return { key: normalizeAuditUrl(url), label, url };
  });
  const [pageKey, setPageKey] = useState(pages[0]?.key || "");
  const [personaId, setPersonaId] = useState("");
  useEffect(() => {
    setPageKey(pages[0]?.key || "");
    setPersonaId("");
  }, [run.id]);

  const page = pages.find((item) => item.key === pageKey) || pages[0];
  const sessions = page
    ? run.journeys.filter((journey) => normalizeAuditUrl(journey.target_url || run.target_url) === page.key)
    : [];
  const session = sessions.find((journey) => journey.persona === personaId) || sessions[0];
  const shot = session?.steps?.find((step) => step.shot)?.shot;
  const findings = run.findings.filter((finding) => finding.status !== "false_positive" && (
    page && finding.page_url
      ? normalizeAuditUrl(finding.page_url) === page.key
      : pages.length === 1
  ));
  const hotspots = [];
  if (session && shot) {
    findings.forEach((finding) => {
      (finding.evidence?.items || []).forEach((item) => {
        (item.positions || []).filter((position) =>
          position.persona === session.persona && position.shot === shot &&
          position.pageWidth > 0 && position.pageHeight > 0
        ).forEach((position) => {
          const x = 100 * (position.x + position.width / 2) / position.pageWidth;
          const y = 100 * (position.y + position.height / 2) / position.pageHeight;
          if (!Number.isFinite(x) || !Number.isFinite(y) ||
              position.width / position.pageWidth > 0.8 ||
              position.height / position.pageHeight > 0.7) return;
          let hotspot = hotspots.find((item) => Math.abs(item.x - x) < 3.5 && Math.abs(item.y - y) < 2.5);
          if (!hotspot) {
            hotspot = { x, y, weight: 0, findings: [] };
            hotspots.push(hotspot);
          }
          if (!hotspot.findings.some((item) => item.id === finding.id)) {
            hotspot.findings.push(finding);
            hotspot.weight += findingPriority(finding);
          }
        });
      });
    });
  }
  hotspots.sort((a, b) => b.weight - a.weight);
  const visibleHotspots = hotspots.slice(0, 40);
  const maxWeight = Math.max(1, ...visibleHotspots.map((item) => item.weight));
  const mappedIds = new Set(visibleHotspots.flatMap((item) => item.findings.map((finding) => finding.id)));
  const priorityFindings = [...findings].sort((a, b) => findingPriority(b) - findingPriority(a));

  return (
    <Section title="AI-powered UX heatmap"
      hint="Agent findings are mapped to recorded element positions. Hotspot priority reflects severity and affected personas—not clicks or attention tracking.">
      <div className="grid gap-4 px-5 pb-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(280px,.75fr)]">
        <div>
          <div className="max-h-[640px] overflow-auto rounded-xl border border-line bg-surface">
            {shot ? (
              <div className="relative">
                <img src={shot} alt={`${page?.label || "Website page"} captured for ${session.name}`}
                  loading="lazy" className="block h-auto w-full" />
                <div className="pointer-events-none absolute inset-0">
                  {visibleHotspots.map((hotspot, index) => {
                    const intensity = hotspot.weight / maxWeight;
                    const size = 28 + Math.round(20 * intensity);
                    return (
                      <button key={`${hotspot.x}-${hotspot.y}-${index}`} type="button"
                        className="pointer-events-auto absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/90 text-[10px] font-bold text-white shadow-lg transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
                        style={{
                          left: `${Math.min(99, Math.max(1, hotspot.x))}%`,
                          top: `${Math.min(99, Math.max(1, hotspot.y))}%`,
                          width: size, height: size,
                          background: `radial-gradient(circle, rgba(220,38,38,${0.82 * intensity}) 0%, rgba(249,115,22,${0.56 * intensity}) 58%, rgba(249,115,22,0) 100%)`,
                          boxShadow: `0 0 ${size}px rgba(239,68,68,${0.22 + 0.28 * intensity})`,
                        }}
                        title={`${hotspot.findings.length} issue${hotspot.findings.length === 1 ? "" : "s"} · priority ${hotspot.weight}`}
                        aria-label={`Open ${hotspot.findings.length} finding${hotspot.findings.length === 1 ? "" : "s"} at this page location`}
                        onClick={() => openFinding(hotspot.findings[0].id)}>
                        {hotspot.findings.length}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid min-h-64 place-items-center px-6 text-center text-[13px] text-ink-3">
                No saved page capture is available for this persona session.
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-3">
            <span>Lower priority</span>
            <span className="h-2 flex-1 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-red-600" aria-hidden="true" />
            <span>Higher priority</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-[11px] font-medium text-ink-3">
              Audited page
              <select aria-label="Heatmap page" value={page?.key || ""}
                onChange={(event) => { setPageKey(event.target.value); setPersonaId(""); }}
                className="mt-1 block h-9 w-full rounded-md border border-line bg-white px-2 text-[12px] text-ink">
                {pages.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
              </select>
            </label>
            <label className="text-[11px] font-medium text-ink-3">
              Evidence session
              <select aria-label="Heatmap persona" value={session?.persona || ""}
                onChange={(event) => setPersonaId(event.target.value)}
                className="mt-1 block h-9 w-full rounded-md border border-line bg-white px-2 text-[12px] text-ink">
                {sessions.map((item) => <option key={item.persona} value={item.persona}>{firstName(item.name)}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-line bg-surface p-3">
              <div className="text-xl font-semibold num">{findings.length}</div>
              <div className="text-[11px] text-ink-3">findings on this page</div>
            </div>
            <div className="rounded-lg border border-line bg-surface p-3">
              <div className="text-xl font-semibold num">{visibleHotspots.length}</div>
              <div className="text-[11px] text-ink-3">mapped hotspots</div>
            </div>
          </div>

          {priorityFindings[0] ? (
            <div className="rounded-lg border border-line p-3">
              <div className="label mb-2">Highest-priority insight</div>
              <button type="button" onClick={() => openFinding(priorityFindings[0].id)}
                className="flex w-full items-start gap-2 text-left hover:text-brand-700">
                <SevBadge s={priorityFindings[0].severity} />
                <span className="min-w-0 flex-1 text-[12px] font-semibold">{priorityFindings[0].title}</span>
                <span className="text-[11px] text-ink-3">{priorityFindings[0].personas?.length || 1} agents</span>
              </button>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-2">{priorityFindings[0].why}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-ink-3"><b>Suggested fix:</b> {priorityFindings[0].fix}</p>
            </div>
          ) : <p className="rounded-lg bg-surface p-3 text-[12px] text-ink-3">No scored findings are available for this page.</p>}

          {findings.length > mappedIds.size && (
            <p className="text-[11px] leading-relaxed text-ink-3">
              {findings.length - mappedIds.size} finding{findings.length - mappedIds.size === 1 ? "" : "s"} lack a precise element position in this session; no location is guessed.
            </p>
          )}

          {priorityFindings.length > 1 && (
            <div className="space-y-1">
              <div className="label">More prioritized findings</div>
              {priorityFindings.slice(1, 5).map((finding) => (
                <button key={finding.id} type="button" onClick={() => openFinding(finding.id)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-surface">
                  <SevBadge s={finding.severity} />
                  <span className="min-w-0 flex-1 truncate">{finding.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

export default function Overview({ run, v1, v2, runs = [], personas, go, selectRun, startRun, openFinding, openSession }) {
  const m = metrics(run);
  if (!run) {
    return (
      <Empty icon="spark" title="Test your product with five real-world personas"
        body="PersonaLens drives a real browser as a first-time user, an older adult, a low-vision user, a non-native speaker and a power user, then ranks what got in their way."
        action={<button className="btn-primary h-10 px-5" onClick={() => startRun("v1")}><Icon n="play" size={14} />Run baseline test</button>} />
    );
  }
  const history = scoreHistory(run, runs);
  if (run.target_url) {
    const reportFindings = run.findings;
    return (
      <div className="space-y-5 animate-rise">
        <Section title="Executive summary" hint="Read-only browser audit. No forms were submitted and no controls were activated."
          action={<button className="btn-ghost" onClick={() => go("agents")}>Discuss with agents<Icon n="arrow" size={14} /></button>}>
          <div className="grid gap-5 px-5 pb-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(230px,.7fr)]">
            <div>
              <a href={run.target_url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 truncate text-[13px] font-medium text-brand-700 hover:underline">
                <span className="truncate">{run.target_url}</span><Icon n="external" size={13} />
              </a>
              <p className="mt-3 text-[14px] leading-relaxed text-ink-2">{run.report_summary || "The audit completed. Review the evidence and implementation notes below."}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-ink-3">
                <span>{run.target_pages?.length || 1} page{run.target_pages?.length === 1 ? "" : "s"} reviewed</span>
                <span>{m.sessions} persona sessions</span>
                <span>{new Date(run.created * 1000).toLocaleString()}</span>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <Kpi label="Experience score" foot={<ScoreTrend run={run} history={history} />}><div className="text-2xl font-semibold num">{m.score}<span className="text-base text-ink-3"> / 100</span></div></Kpi>
              <Kpi label="Scored findings"><div className="text-2xl font-semibold num">{m.total}</div></Kpi>
              <Kpi label="Open (pending)"><div className="text-2xl font-semibold num">{m.pending}</div></Kpi>
              <Kpi label="Sessions completed"><div className="text-2xl font-semibold num">{m.completed}<span className="text-base text-ink-3"> / {m.sessions}</span></div></Kpi>
            </div>
          </div>
        </Section>

        <div className="grid gap-5 xl:grid-cols-2">
          <SeverityFunnel findings={reportFindings} openFinding={openFinding} />
          <PersonaRisk personas={personas} findings={reportFindings} openFinding={openFinding} />
        </div>
        <AIHeatmap run={run} openFinding={openFinding} />
        <CategoryHeatmap run={run} openFinding={openFinding} />

        <Section title="Findings and implementation notes" hint="Evidence, criteria, ownership, and acceptance checks mirror the downloadable report."
          action={<button className="btn-ghost" onClick={() => go("findings")}>Review findings<Icon n="arrow" size={14} /></button>}>
          {reportFindings.length ? (
            <ol className="divide-y divide-line border-t border-line">
              {reportFindings.map((finding) => {
                const evidence = finding.evidence || {};
                return (
                  <li key={finding.id} className="p-5">
                    <div className="flex flex-wrap items-start gap-3">
                      <SevBadge s={finding.severity} />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[14px] font-semibold">{finding.title}</h3>
                        <p className="mt-1 text-[12px] text-ink-3">
                          {typeLabel(finding.type)} · {finding.personas.length} persona{finding.personas.length === 1 ? "" : "s"}
                          {finding.page_url && <> · <a href={finding.page_url} target="_blank" rel="noreferrer" className="break-all text-brand-700 hover:underline">{finding.page_url}</a></>}
                        </p>
                      </div>
                      {finding.confidence != null && <span className="text-[11px] text-ink-3">{Math.round(finding.confidence * 100)}% confidence</span>}
                      <StatusPill s={finding.status || "pending"} />
                    </div>
                    <div className="mt-4 grid gap-4 lg:grid-cols-2">
                      <div className="space-y-3">
                        <div>
                          <h4 className="text-[11px] font-semibold text-ink-3">Why it matters</h4>
                          <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{finding.why}</p>
                        </div>
                        <div>
                          <h4 className="text-[11px] font-semibold text-ink-3">Suggested change</h4>
                          <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{finding.fix}</p>
                        </div>
                        {finding.acceptance_criteria && (
                          <div>
                            <h4 className="text-[11px] font-semibold text-ink-3">How to verify</h4>
                            <p className="mt-1 text-[12px] leading-relaxed text-ink-2">{finding.acceptance_criteria}</p>
                          </div>
                        )}
                      </div>
                      <div className="rounded-lg border border-line bg-surface p-3">
                        <h4 className="text-[11px] font-semibold text-ink-3">Observed evidence</h4>
                        {evidence.observed && <p className="mt-1 text-[12px] text-ink-2"><span className="font-medium">Observed:</span> {evidence.observed}</p>}
                        {evidence.expected && <p className="mt-1 text-[12px] text-ink-2"><span className="font-medium">Expected:</span> {evidence.expected}</p>}
                        {finding.wcag_criterion && <p className="mt-2 text-[11px] text-ink-3">{finding.wcag_criterion}</p>}
                        {evidence.items?.length > 0 ? (
                          <ul className="mt-2 space-y-2 border-t border-line pt-2">
                            {evidence.items.slice(0, 3).map((item, index) => (
                              <li key={`${item.selector || "evidence"}-${index}`} className="text-[11px] leading-relaxed text-ink-2">
                                {item.selector && <code className="block break-all font-mono text-ink-3">{item.selector}</code>}
                                {item.observed && <span>{item.observed}</span>}
                                {item.expected && <span> · Expected: {item.expected}</span>}
                              </li>
                            ))}
                          </ul>
                        ) : <p className="mt-2 text-[11px] text-ink-3">No selector-level measurement was recorded for this item.</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                      <p className="text-[11px] text-ink-3">
                        Owner: <span className="font-medium text-ink-2">{finding.suggested_owner || "Product team"}</span>
                        {finding.estimated_effort && <> · Effort: <span className="font-medium text-ink-2">{finding.estimated_effort}</span></>}
                      </p>
                      <button className="btn-ghost h-8" onClick={() => openFinding(finding.id)}>Open finding<Icon n="arrow" size={13} /></button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <p className="px-5 pb-5 text-[13px] text-ok">No open issues were identified in this page audit.</p>}
        </Section>
      </div>
    );
  }
  const base = run.version === "v2" ? v1 : null;
  const bm = metrics(base);
  const steps = [
    { k: "Run baseline test", d: "Five personas try the current build (v1) across three journeys.", done: !!v1, cta: { label: "Run baseline test", fn: () => startRun("v1") } },
    { k: "Triage findings", d: "Accept or reject what the AI found, so only real issues reach Jira.", done: !!v1 && v1.findings.some((f) => f.status !== "pending"), cta: { label: "Review findings", fn: () => { if (v1) selectRun(v1.id); go("findings"); } } },
    { k: "Re-test the fix", d: "Run the same personas against the remediated build (v2).", done: !!v2, cta: { label: "Run on v2", fn: () => startRun("v2") } },
    { k: "Prove the impact", d: "See what was resolved, and what still needs work.", done: false, cta: { label: "Open comparison", fn: () => go("compare") } },
  ];
  const cur = steps.findIndex((s) => !s.done);
  steps.forEach((s, i) => (s.current = i === cur));

  const plist = personas.length ? personas : [...new Map(run.journeys.map((j) => [j.persona, { id: j.persona, name: j.name }])).values()];

  return (
    <div className="space-y-5 animate-rise">
      <Steps steps={steps} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Experience score" foot={<ScoreTrend run={run} history={history} previousRun={base} />}>
          <div className="flex items-center gap-4">
            <Ring value={m.score} color={scoreTone(m.score)} />
            <div className="text-[13px] leading-snug text-ink-3">{m.score >= 85 ? "Ready to ship" : m.score >= 60 ? "Needs work" : "Blocking issues"}</div>
          </div>
        </Kpi>
        <Kpi label="Open (pending)" foot={`${m.total} scored findings`}>
          <div className="text-3xl font-semibold tracking-tight num">{m.pending}</div>
        </Kpi>
        <Kpi label="Journey completion" foot={base ? <span className="flex items-center gap-1.5"><Delta from={bm.completion} to={m.completion} good="up" unit=" pts" /> vs baseline</span> : `${m.completed} of ${m.sessions} persona sessions`}>
          <div className="text-3xl font-semibold tracking-tight num">{m.completion}<span className="text-xl text-ink-3">%</span></div>
        </Kpi>
        <Kpi label="Triage progress" foot={`${m.accepted} accepted · ${m.rejected} rejected · ${m.pending} to review`}>
          <div className="text-3xl font-semibold tracking-tight num">{m.total - m.pending}<span className="text-xl text-ink-3"> / {m.total}</span></div>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <span className="bg-ok" style={{ width: `${(100 * m.accepted) / (m.total || 1)}%` }} />
            <span className="bg-slate-400" style={{ width: `${(100 * m.rejected) / (m.total || 1)}%` }} />
          </div>
        </Kpi>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Section title="Persona × journey outcomes" hint="Each bar segment is one step. Amber marks friction; red is where the persona gave up."
          action={<div className="hidden items-center gap-3 text-xs text-ink-3 md:flex"><Lg c="bg-green-500/70">Smooth</Lg><Lg c="bg-amber-400">Friction</Lg><Lg c="bg-red-500">Abandoned</Lg></div>}>
          <div className="overflow-x-auto px-5 pb-5">
            <div className="grid min-w-[620px] gap-2" style={{ gridTemplateColumns: "190px repeat(3, minmax(0,1fr))" }}>
              <div />
              {JOURNEY_ORDER.map((j) => <div key={j} className="px-1 pb-1 text-[13px] font-semibold">{JOURNEYS[j].label}</div>)}
              {plist.map((p) => (
                <div key={p.id} className="contents">
                  <div className="flex items-center gap-2.5 pr-2">
                    <Avatar p={p} size={30} />
                    <div className="min-w-0"><div className="truncate text-[13px] font-semibold">{firstName(p.name)}</div><div className="truncate text-xs text-ink-3">{personaRole(p.name)}</div></div>
                  </div>
                  {JOURNEY_ORDER.map((jr) => {
                    const j = run.journeys.find((x) => x.persona === p.id && x.journey === jr);
                    return <Outcome key={jr} j={j} onClick={() => openSession(p.id, jr)} />;
                  })}
                </div>
              ))}
            </div>
          </div>
        </Section>

        <div className="space-y-5">
          <SeverityFunnel findings={run.findings} openFinding={openFinding} />
          <PersonaRisk personas={plist} findings={run.findings} openFinding={openFinding} />
        </div>
      </div>

      <CategoryHeatmap run={run} openFinding={openFinding} />

      <Section title="Fix these first" hint="Ranked by severity, then by how many personas are affected."
        action={<button className="btn-ghost" onClick={() => go("findings")}>All findings<Icon n="arrow" size={14} /></button>}>
        {run.findings.length === 0 ? (
          <p className="px-5 pb-5 text-[13px] text-ok">Nothing to fix. This build passed every persona journey.</p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {run.findings.slice(0, 5).map((f, i) => (
              <li key={f.id}>
                <button onClick={() => openFinding(f.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left transition hover:bg-surface">
                  <span className="w-5 text-sm font-semibold text-ink-3 num">{i + 1}</span>
                  <SevBadge s={f.severity} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold">{f.title}</span><span className="block truncate text-xs text-ink-3">{JOURNEYS[f.journey]?.label} · {typeLabel(f.type)}</span></span>
                  <span className="hidden max-w-48 truncate text-right text-[11px] text-ink-3 lg:block">
                    {f.suggested_owner || "Product team"} · {f.estimated_effort || "Effort unestimated"} · {f.personas.length} personas
                  </span>
                  <Icon n="chevron" size={16} className="text-ink-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

const Lg = ({ c, children }) => <span className="inline-flex items-center gap-1.5"><span className={`h-1.5 w-4 rounded-full ${c}`} />{children}</span>;
