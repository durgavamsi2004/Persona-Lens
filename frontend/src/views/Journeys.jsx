import { useEffect, useState } from "react";
import { Avatar, Empty, Icon, SevBadge, useKey } from "../ui.jsx";
import { JOURNEYS, JOURNEY_ORDER, firstName, personaRole, typeLabel } from "../lib.js";

export default function Journeys({ run, sel, setSel, openFinding }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const j = run?.journeys?.find((x) => x.persona === sel?.persona && x.journey === sel?.journey) || run?.journeys?.[0];
  const steps = j?.steps || [];
  const n = steps.length;
  const journeyKeys = [...new Set([...JOURNEY_ORDER, ...(run?.journeys || []).map((x) => x.journey)])];

  useEffect(() => { setStep(0); setPlaying(false); }, [j?.persona, j?.journey, run?.id]);
  useEffect(() => {
    if (!playing || !n) return;
    const t = setInterval(() => setStep((s) => { if (s >= n - 1) { setPlaying(false); return s; } return s + 1; }), 1700);
    return () => clearInterval(t);
  }, [playing, n]);
  useKey((e) => {
    if (!n) return;
    if (e.key === "ArrowRight") setStep((s) => Math.min(n - 1, s + 1));
    else if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    else if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
  }, [n]);

  if (!j) return <Empty icon="journeys" title="No sessions recorded" body="This run has no persona sessions." />;
  const s = steps[Math.min(step, Math.max(0, n - 1))];
  const issues = run.findings.filter((f) => f.journey === j.journey && f.personas.includes(j.persona));
  const friction = steps.some((item) => item.friction);
  const url = `/demo/${run.version}/${j.journey}`;
  const persona = { id: j.persona, name: j.name };

  return (
    <div className="grid gap-5 animate-rise xl:grid-cols-[260px_1fr_320px]">
      {/* session picker */}
      <nav aria-label="Sessions" className="card max-h-[calc(100vh-150px)] self-start overflow-y-auto p-2 xl:sticky xl:top-[88px]">
        {journeyKeys.map((jr) => (
          <div key={jr} className="mb-1">
            <div className="label px-2.5 pb-1 pt-2.5">{JOURNEYS[jr]?.label || "Website page"}</div>
            {run.journeys.filter((x) => x.journey === jr).map((x) => {
              const on = x.persona === j.persona && x.journey === j.journey;
              const friction = x.steps.some((t) => t.friction);
              const outcome = !x.completed ? "Abandoned" : friction ? "Completed with friction" : "Completed";
              return (
                <button key={x.persona + x.journey} onClick={() => setSel({ persona: x.persona, journey: x.journey })} aria-current={on}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${on ? "bg-brand-50" : "hover:bg-surface"}`}>
                  <Avatar p={{ id: x.persona, name: x.name }} size={26} />
                  <span className="min-w-0 flex-1"><span className={`block truncate text-[13px] font-medium ${on ? "text-brand-700" : ""}`}>{firstName(x.name)}</span></span>
                  <span className={`h-2 w-2 rounded-full ${!x.completed ? "outcome-dot-abandon" : friction ? "outcome-dot-friction" : "outcome-dot-complete"}`} title={outcome} aria-label={outcome} />
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* replay */}
      <section className="card min-w-0 overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Avatar p={persona} size={36} />
            <div>
              <h2 className="text-[15px] font-semibold leading-tight">{firstName(j.name)} <span className="font-normal text-ink-3">· {personaRole(j.name)}</span></h2>
              <p className="text-[13px] text-ink-3">Goal: {j.goal}. {JOURNEYS[j.journey]?.label || "Website page audit"}</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${!j.completed ? "outcome-abandon" : friction ? "outcome-friction" : "outcome-complete"}`}>
            <Icon n={!j.completed ? "x" : friction ? "alert" : "check"} size={12} sw={2.5} />
            {!j.completed ? "Abandoned" : friction ? "Completed with friction" : "Completed"}
          </span>
        </header>

        <div className="bg-slate-100/70 p-4 sm:p-6">
          <div className="overflow-hidden rounded-xl border border-slate-300/70 bg-white shadow-pop">
            <div className="flex items-center gap-3 border-b border-line bg-slate-50 px-3 py-2">
              <span className="flex gap-1.5" aria-hidden="true"><i className="h-2.5 w-2.5 rounded-full bg-red-300" /><i className="h-2.5 w-2.5 rounded-full bg-amber-300" /><i className="h-2.5 w-2.5 rounded-full bg-green-300" /></span>
              <span className="min-w-0 flex-1 truncate rounded-md border border-line bg-white px-3 py-1 text-xs text-ink-3 num">{j.target_url || `meridian.demo${url.replace("/demo", "")}`}</span>
            </div>
            {s?.shot ? <ReplayCapture key={s.shot} src={s.shot} alt={`${firstName(j.name)}: ${s.action}`} /> : (
              <div className="grid aspect-[5/4] place-items-center px-6 text-center">
                <p className="max-w-sm text-[13px] leading-relaxed text-ink-3">
                  {n ? "No screenshot was recorded for this step. The session timeline remains available below." : "This session has no recorded steps to replay."}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-line px-5 py-3">
          <button className="btn-ghost h-9 w-9 !px-0" aria-label="Previous step" onClick={() => setStep((x) => Math.max(0, x - 1))} disabled={!n || step === 0}><Icon n="back" size={15} /></button>
          <button className="btn-primary h-9 w-9 !px-0" aria-label={playing ? "Pause" : "Play session"} onClick={() => { if (step >= n - 1) setStep(0); setPlaying((p) => !p); }} disabled={!n}><Icon n={playing ? "pause" : "play"} size={14} /></button>
          <button className="btn-ghost h-9 w-9 !px-0" aria-label="Next step" onClick={() => setStep((x) => Math.min(n - 1, x + 1))} disabled={!n || step >= n - 1}><Icon n="fwd" size={15} /></button>
          <div className="mx-2 flex flex-1 items-center gap-1.5" role="group" aria-label="Steps">
            {steps.map((t, i) => (
              <button key={i} onClick={() => setStep(i)} aria-label={`Step ${i + 1}: ${t.action}`} aria-current={i === step}
                className="group relative h-6 flex-1">
                <span className={`absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full transition ${i <= step ? (t.friction ? "bg-amber-400" : "bg-brand-500") : "bg-slate-200"} ${i === step ? "ring-4 ring-brand-100" : ""}`} />
              </button>
            ))}
          </div>
          <span className="hidden text-xs text-ink-3 num sm:block">{n ? `${step + 1} / ${n}` : "No steps"}</span>
        </div>
      </section>

      {/* timeline + issues */}
      <div className="space-y-5">
        <section className="card">
          <header className="px-5 pt-4 pb-2"><h3 className="text-[15px] font-semibold">Session timeline</h3></header>
          <ol className="px-3 pb-3">
            {steps.map((t, i) => {
              const last = !j.completed && i === n - 1;
              return (
                <li key={i}>
                  <button onClick={() => setStep(i)} aria-current={i === step}
                    className={`flex w-full gap-3 rounded-lg px-2 py-2.5 text-left transition ${i === step ? "bg-brand-50" : "hover:bg-surface"}`}>
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white ${last ? "outcome-dot-abandon" : t.friction ? "outcome-dot-friction" : "outcome-dot-complete"}`}>
                      {last ? <Icon n="x" size={11} sw={3} /> : t.friction ? "!" : <Icon n="check" size={11} sw={3} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold">{t.action}</span>
                      <span className="block text-xs text-ink-3">{t.note}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="card">
          <header className="px-5 pt-4 pb-2"><h3 className="text-[15px] font-semibold">Issues {firstName(j.name)} hit <span className="ml-1 text-ink-3 num">{issues.length}</span></h3></header>
          {issues.length === 0 ? (
            <p className="px-5 pb-4 text-[13px] text-ok">{run.target_url ? "No issues were identified on this page." : "No issues on this journey."}</p>
          ) : (
            <ul className="px-2 pb-2">
              {issues.map((f) => (
                <li key={f.id}>
                  <button onClick={() => openFinding(f.id)} className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition hover:bg-surface">
                    <SevBadge s={f.severity} className="mt-0.5 shrink-0" />
                    <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{f.title}</span><span className="block text-xs text-ink-3">{typeLabel(f.type)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="px-1 text-xs text-ink-3">Shortcuts: <kbd className="rounded border border-line bg-white px-1">←</kbd> <kbd className="rounded border border-line bg-white px-1">→</kbd> step, <kbd className="rounded border border-line bg-white px-1">Space</kbd> play</p>
      </div>
    </div>
  );
}

function ReplayCapture({ src, alt }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (failed) {
    return <div className="grid aspect-[5/4] place-items-center px-6 text-center text-[13px] text-ink-3">The saved screenshot is unavailable. The session timeline remains available below.</div>;
  }
  return (
    <div className="evidence-shot relative aspect-[5/4] overflow-hidden">
      <img src={src} alt={alt} onError={() => setFailed(true)} className="absolute left-[-40%] top-0 max-w-none" style={{ width: "180%" }} />
      <span className="evidence-fidelity-hint absolute bottom-2 right-2 z-10 rounded bg-black/75 px-2 py-1 text-[10px] text-white">Full fidelity on hover</span>
    </div>
  );
}
