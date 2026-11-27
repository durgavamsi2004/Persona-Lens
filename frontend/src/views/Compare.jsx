import { useEffect, useState } from "react";
import { Delta, Empty, Icon, PageShot, Ring, Section, Segmented, SevBadge } from "../ui.jsx";
import { JOURNEYS, JOURNEY_ORDER, metrics, normalizeAuditUrl, scoreTone, typeLabel } from "../lib.js";

function Big({ label, a, b, good, unit = "", ring }) {
  return (
    <div className="card p-5">
      <div className="label">{label}</div>
      <div className="mt-3 flex items-center gap-4">
        {ring ? <Ring value={b} color={scoreTone(b)} size={76} stroke={8} label={label} /> : <span className="text-4xl font-semibold tracking-tight num">{b}<span className="text-2xl text-ink-3">{unit}</span></span>}
        <div>
          <div className="text-[13px] text-ink-3">was <span className="font-semibold text-ink-2 num">{a}{unit}</span></div>
          <Delta from={a} to={b} good={good} unit={unit === "%" ? " pts" : ""} />
        </div>
      </div>
    </div>
  );
}

function Shot({ run, label, journey, tone }) {
  const j = run.journeys.find((x) => x.journey === journey);
  const s = j?.steps[0];
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
        <span className={`rounded-md px-1.5 py-0.5 text-xs ${tone}`}>{run.version}</span>{label}
      </figcaption>
      <div className="evidence-shot overflow-hidden rounded-xl border border-slate-300/70 shadow-card">
        {s && <PageShot src={s.shot} alt={`${JOURNEYS[journey].label} page in ${run.version}`} ratio="1 / 1" zoom={2} />}
      </div>
    </figure>
  );
}

function WebsiteComparison({ run, runs, startUrlRun, openFinding, running }) {
  const targetKey = normalizeAuditUrl(run.target_url);
  const audits = runs
    .filter((item) => normalizeAuditUrl(item.target_url || "") === targetKey && item.status === "done")
    .sort((a, b) => a.created - b.created);
  const other = audits
    .filter((item) => item.id !== run.id)
    .sort((a, b) => Math.abs(a.created - run.created) - Math.abs(b.created - run.created))[0];

  if (!other) {
    return (
      <div className="card p-6">
        <h2 className="text-[17px] font-semibold">Compare audits for this application</h2>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-3">
          Only one completed audit exists for <span className="font-medium text-ink-2">{run.target_url}</span>.
          Run another after making changes to see which findings were resolved or introduced.
        </p>
        <button className="btn-primary mt-4" disabled={running} onClick={() => startUrlRun(run.target_url)}>
          <Icon n="play" size={14} />Run another audit
        </button>
      </div>
    );
  }

  const beforeRun = other.created <= run.created ? other : run;
  const afterRun = other.created <= run.created ? run : other;
  const before = metrics(beforeRun), after = metrics(afterRun);
  const afterIds = new Set(afterRun.findings.map((finding) => finding.id));
  const beforeIds = new Set(beforeRun.findings.map((finding) => finding.id));
  const resolved = beforeRun.findings.filter((finding) => !afterIds.has(finding.id));
  const introduced = afterRun.findings.filter((finding) => !beforeIds.has(finding.id));
  const date = new Date(beforeRun.created * 1000).toLocaleString();
  const dateText = `Compared with audit from ${date}`;
  const changedList = (items, runId, emptyText) => items.length ? (
    <ul className="divide-y divide-line border-t border-line">
      {items.map((finding) => (
        <li key={finding.id}>
          <button onClick={() => openFinding(finding.id, runId)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface">
            <SevBadge s={finding.severity} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">{finding.title}</span>
              <span className="block text-xs text-ink-3">{typeLabel(finding.type)} · {finding.personas.length} persona{finding.personas.length === 1 ? "" : "s"}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  ) : <p className="px-5 pb-5 text-[13px] text-ink-3">{emptyText}</p>;

  const captureFor = (audit) =>
    audit.findings?.find((finding) => finding.shot)?.shot ||
    audit.journeys?.flatMap((journey) => journey.steps || []).find((step) => step.shot)?.shot;
  const AuditCapture = ({ audit, label, tone }) => {
    const [failed, setFailed] = useState(false);
    const src = captureFor(audit);
    useEffect(() => setFailed(false), [src]);
    return (
      <figure className="evidence-shot relative min-w-0 overflow-hidden rounded-xl border border-line bg-white">
        <figcaption className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
          <span className="text-[13px] font-semibold">{label}</span>
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${tone}`}>{new Date(audit.created * 1000).toLocaleDateString()}</span>
        </figcaption>
        {src && !failed
          ? <><img src={src} alt={`${label} browser capture of ${audit.target_url}`} onError={() => setFailed(true)} className="aspect-video w-full bg-surface object-contain" /><span className="evidence-fidelity-hint absolute bottom-2 right-2 rounded bg-black/75 px-2 py-1 text-[10px] text-white">Full fidelity on hover</span></>
          : <div className="grid aspect-video place-items-center px-5 text-center text-[12px] leading-relaxed text-ink-3">
              {failed ? "The saved capture is unavailable for this audit." : "No browser screenshot was recorded for this audit."}
            </div>}
      </figure>
    );
  };

  return (
    <div className="space-y-5 animate-rise">
      <div className="card flex flex-wrap items-start gap-4 p-5">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-surface text-ink-2"><Icon n="compare" size={20} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold tracking-tight">Before and after</h2>
          <a href={run.target_url} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-[13px] text-brand-700 hover:underline">{run.target_url}</a>
          <p className="mt-1 text-[13px] text-ink-3">{dateText} · {resolved.length} finding{resolved.length === 1 ? "" : "s"} no longer detected</p>
        </div>
        <button className="btn-ghost" disabled={running} onClick={() => startUrlRun(run.target_url)}><Icon n="play" size={14} />Audit again</button>
      </div>

      <Section title="Recorded page captures" hint="Screenshots come from each audit’s browser session; missing captures are reported rather than simulated.">
        <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
          <AuditCapture audit={beforeRun} label="Before" tone="bg-slate-100 text-ink-2" />
          <AuditCapture audit={afterRun} label="After" tone="bg-ok-bg text-ok" />
        </div>
      </Section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Big label="Experience score" a={before.score} b={after.score} good="up" ring />
        <Big label="Persona completion" a={before.completion} b={after.completion} good="up" unit="%" />
        <Big label="Findings" a={before.total} b={after.total} good="down" />
        <Big label="Critical findings" a={before.bySev[4]} b={after.bySev[4]} good="down" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title={`No longer detected (${resolved.length})`} hint="Present in the earlier audit and absent in the later audit.">
          {changedList(resolved, beforeRun.id, "No findings disappeared between these audits.")}
        </Section>
        <Section title={`New in the later audit (${introduced.length})`} hint="Absent in the earlier audit and present in the later audit.">
          {changedList(introduced, afterRun.id, "No new findings were introduced.")}
        </Section>
      </div>
    </div>
  );
}

export default function Compare({ run, runs = [], v1, v2, startRun, startUrlRun, running, openFinding }) {
  const [jr, setJr] = useState("signup");
  if (run?.target_url) return <WebsiteComparison run={run} runs={runs} startUrlRun={startUrlRun} openFinding={openFinding} running={running} />;
  if (!v1 || !v2) {
    return (
      <Empty icon="compare" title="Run both versions to compare"
        body={!v1 ? "Start with a baseline run on v1, the build that contains the planted UX problems." : "You have a baseline. Now run the same personas against the remediated build (v2) to measure the improvement."}
        action={<button className="btn-primary h-10 px-5" onClick={() => startRun(!v1 ? "v1" : "v2")}><Icon n="play" size={14} />Run {!v1 ? "baseline (v1)" : "remediated build (v2)"}</button>} />
    );
  }
  const a = metrics(v1), b = metrics(v2);
  const idsB = new Set(v2.findings.map((f) => f.id));
  const resolved = v1.findings.filter((f) => !idsB.has(f.id));
  const remaining = v2.findings;
  const groups = Object.entries(resolved.reduce((g, f) => {
    const x = (g[f.type] ||= { sev: 0, js: [] });
    x.sev = Math.max(x.sev, f.severity); x.js.push(f.journey);
    return g;
  }, {})).sort((x, y) => y[1].sev - x[1].sev);
  const jrows = JOURNEY_ORDER.map((k) => ({
    k,
    fa: v1.findings.filter((f) => f.journey === k).length, fb: v2.findings.filter((f) => f.journey === k).length,
    ca: v1.journeys.filter((j) => j.journey === k && j.completed).length, cb: v2.journeys.filter((j) => j.journey === k && j.completed).length,
    n: v1.journeys.filter((j) => j.journey === k).length,
  }));

  return (
    <div className="space-y-5 animate-rise">
      <div className="card flex flex-wrap items-center gap-4 border-brand-200 bg-brand-50 p-5">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500 text-white"><Icon n="spark" size={20} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold tracking-tight">
            {resolved.length} of {v1.findings.length} issues resolved · experience score {a.score} → {b.score}
          </h2>
          <p className="text-[13px] text-ink-3">Same five personas, same three journeys, re-tested against the remediated build.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Big label="Experience score" a={a.score} b={b.score} good="up" ring />
        <Big label="Journey completion" a={a.completion} b={b.completion} good="up" unit="%" />
        <Big label="Open findings" a={a.total} b={b.total} good="down" />
        <Big label="Critical issues" a={a.bySev[4]} b={b.bySev[4]} good="down" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="By journey" hint="Findings and completed persona sessions, before and after.">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead><tr className="border-y border-line bg-surface text-left">
                <th className="label px-5 py-2.5">Journey</th><th className="label px-3 py-2.5">Findings</th><th className="label px-5 py-2.5">Completed</th></tr></thead>
              <tbody className="divide-y divide-line">
                {jrows.map((r) => (
                  <tr key={r.k}>
                    <td className="px-5 py-3 font-semibold">{JOURNEYS[r.k].label}</td>
                    <td className="px-3 py-3 num"><span className="text-ink-3">{r.fa}</span> <Icon n="arrow" size={12} className="mx-1 inline text-ink-3" /> <span className="font-semibold">{r.fb}</span></td>
                    <td className="px-5 py-3 num"><span className="text-ink-3">{r.ca}/{r.n}</span> <Icon n="arrow" size={12} className="mx-1 inline text-ink-3" /> <span className="font-semibold text-ok">{r.cb}/{r.n}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title={remaining.length ? "Still open in v2" : "Nothing left open in v2"} hint={remaining.length ? "These need another pass before release." : "Every persona now completes every journey."}>
          {remaining.length === 0 ? (
            <div className="mx-5 mb-5 flex items-center gap-3 rounded-xl bg-ok-bg p-4 text-ok"><Icon n="check" size={20} sw={2.5} /><span className="text-[13px] font-semibold">Zero findings across {v2.journeys.length} persona sessions.</span></div>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {remaining.slice(0, 5).map((f) => (
                <li key={f.id}><button onClick={() => openFinding(f.id, v2.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface"><SevBadge s={f.severity} /><span className="min-w-0 flex-1 truncate text-[13px] font-medium">{f.title}</span></button></li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title="What each persona actually saw" hint="First screen of the journey, as captured by the test browser."
        action={<Segmented label="Journey" value={jr} onChange={setJr} options={JOURNEY_ORDER.map((k) => ({ value: k, label: JOURNEYS[k].label }))} />}>
        <div className="grid gap-5 px-5 pb-5 md:grid-cols-2">
          <Shot run={v1} journey={jr} label="Before" tone="bg-red-50 text-sev-crit" />
          <Shot run={v2} journey={jr} label="After" tone="bg-ok-bg text-ok" />
        </div>
      </Section>

      <Section title={`Resolved: ${resolved.length} findings across ${groups.length} categories`} hint="Present in v1, absent from v2.">
        <ul className="grid gap-x-8 gap-y-1 px-5 pb-5 md:grid-cols-2">
          {groups.map(([t, g]) => (
            <li key={t} className="flex items-center gap-2.5 py-1.5 text-[13px]">
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-ok text-white"><Icon n="check" size={10} sw={3.5} /></span>
              <span className="font-medium">{typeLabel(t)}</span>
              <SevBadge s={g.sev} className="ml-1" />
              <span className="ml-auto shrink-0 text-xs text-ink-3">{g.js.length} {g.js.length === 1 ? "journey" : "journeys"}</span>
            </li>
          ))}
          {resolved.length === 0 && <li className="text-[13px] text-ink-3">No issues were resolved between these runs.</li>}
        </ul>
      </Section>
    </div>
  );
}
