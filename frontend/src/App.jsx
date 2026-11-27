import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, Logo, Segmented, ToastHost, useToast } from "./ui.jsx";
import { api, fmtTime, metrics, post } from "./lib.js";
import Overview from "./views/Overview.jsx";
import Journeys from "./views/Journeys.jsx";
import Findings, { Drawer } from "./views/Findings.jsx";
import Compare from "./views/Compare.jsx";
import Personas from "./views/Personas.jsx";
import AgentArena from "./arena/AgentArena.jsx";
import AgentCursor from "./arena/AgentCursor.jsx";
import { mergeAgents } from "./arena/agents.js";

const NAV = [
  { id: "overview", label: "Overview", icon: "overview", title: "Overview" },
  { id: "journeys", label: "Session replay", icon: "journeys", title: "Session replay" },
  { id: "findings", label: "Findings", icon: "findings", title: "Findings & triage" },
  { id: "compare", label: "Before / after", icon: "compare", title: "Before / after" },
  { id: "agents", label: "Agentic workflow", icon: "agents", title: "Agentic workflow" },
  { id: "personas", label: "Personas", icon: "personas", title: "Persona library" },
];
const SIDEBAR_COLLAPSED_KEY = "personalens.sidebar-collapsed";
const THEME_KEY = "personalens.theme";
const viewFromHash = () => {
  const h = location.hash.replace("#/", "");
  return NAV.some((n) => n.id === h) ? h : "overview";
};

function Progress({ run, personas, openWorkflow }) {
  const p = run.progress || { done: 0, total: 15 };
  const pc = Math.round((100 * p.done) / (p.total || 15));
  const agents = mergeAgents(personas, !!run.crawl);
  const active = agents.filter((agent) => run.agents?.[agent.id]?.status === "working");
  const latest = [...(run.agent_log || [])].slice(-8).reverse();
  return (
    <section className="card overflow-hidden" aria-label="Audit progress" aria-live="polite">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[12px] font-medium text-brand-700"><span className="h-2 w-2 rounded-full bg-brand-600" />Audit in progress</div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Agents are reviewing the site</h2>
          <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-ink-3">{run.crawl && run.crawl_status === "discovering"
          ? `Discovering up to ${run.max_pages} same-origin pages before the read-only audits.`
          : run.target_url
            ? `Each persona reviews ${run.target_pages?.length || 1} page${run.target_pages?.length === 1 ? "" : "s"} from ${run.target_url} in a read-only browser audit.`
            : "Each persona agent runs its own browser through the demo journeys."}</p>
        </div>
        <button className="btn-ghost shrink-0" onClick={openWorkflow}>Watch agents<Icon n="arrow" size={14} /></button>
      </header>
      <div className="p-5">
        <div className="mb-2 flex items-center justify-between text-[12px] text-ink-3">
          <span>{active.length ? `${active.length} agent${active.length === 1 ? "" : "s"} working` : "Preparing the next audit step"}</span>
          <span className="num">{pc}% · {p.done} of {p.total} sessions</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Audit progress" aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-out" style={{ width: `${pc}%` }} />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(250px,.7fr)]">
          <section aria-label="Agent status">
            <h3 className="mb-2 text-[13px] font-semibold">What each agent is doing</h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {agents.map((agent, index) => {
                const state = run.agents?.[agent.id];
                const status = state?.status || "waiting";
                return (
                  <li key={agent.id} className={`rounded-lg border p-3 ${status === "working" ? "border-brand-200 bg-brand-50/40" : "border-line bg-white"}`}>
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${status === "working" ? "bg-brand-600" : status === "completed" ? "bg-ok" : "bg-slate-300"}`} />
                      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{agent.name}</span>
                      <span className="text-[10px] text-ink-3">{status === "working" ? "Working" : status === "completed" ? "Done" : "Queued"}</span>
                    </div>
                    <p className="mt-1.5 min-h-8 text-[11px] leading-relaxed text-ink-3">{state?.action || agent.role}</p>
                    {status === "working" && (
                      <div className="mt-2 flex items-center gap-2">
                        <AgentCursor phase={index} />
                        <span className="text-[10px] text-brand-700">Illustrative cursor</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <section aria-label="Latest recorded activity">
            <h3 className="mb-2 text-[13px] font-semibold">Latest activity</h3>
            {latest.length ? (
              <ol className="space-y-2 border-l border-line pl-3">
                {latest.map((event) => (
                  <li key={event.id} className="relative text-[11px] leading-relaxed text-ink-2">
                    <span className="absolute -left-[17px] top-1.5 h-2 w-2 rounded-full bg-brand-500" />
                    <span className="font-semibold">{agents.find((agent) => agent.id === event.agent)?.name || event.agent}</span>
                    <span className="text-ink-3"> · {event.action}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="rounded-lg border border-dashed border-line p-4 text-[12px] leading-relaxed text-ink-3">The first event will appear when an agent begins a task. This panel updates from recorded run events.</p>}
          </section>
        </div>
      </div>
    </section>
  );
}

function Shell() {
  const toast = useToast();
  const [runs, setRuns] = useState([]);
  const [personas, setPersonas] = useState([]);
  const [runId, setRunId] = useState(null);
  const [urlInput, setUrlInput] = useState("");
  const [crawlEnabled, setCrawlEnabled] = useState(false);
  const [maxPages, setMaxPages] = useState(5);
  const [maxDepth, setMaxDepth] = useState(1);
  const [view, setViewState] = useState(viewFromHash());
  const [ver, setVer] = useState("v1");
  const [sel, setSel] = useState(null);
  const [session, setSession] = useState({ persona: "first_time", journey: "signup" });
  const [offline, setOffline] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true",
  );
  const [theme, setTheme] = useState(() => {
    try { return window.localStorage.getItem(THEME_KEY) || "system"; }
    catch { return "system"; }
  });

  const go = useCallback((v) => { location.hash = `/${v}`; setMenu(false); window.scrollTo({ top: 0 }); }, []);
  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed));
  }, [sidebarCollapsed]);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0e1117" : "#0b1220");
    };
    applyTheme();
    if (theme === "system") media.addEventListener("change", applyTheme);
    window.localStorage.setItem(THEME_KEY, theme);
    return () => media.removeEventListener("change", applyTheme);
  }, [theme]);
  useEffect(() => { const h = () => setViewState(viewFromHash()); window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);

  const load = useCallback(() => api("/api/runs").then((r) => { setRuns(r); setOffline(false); setRunId((c) => c || r[0]?.id || null); }).catch(() => setOffline(true)), []);
  useEffect(() => { load(); api("/api/personas").then(setPersonas).catch(() => {}); }, [load]);
  const running = runs.some((r) => r.status === "running");
  const run = runs.find((r) => r.id === runId);
  const activeRun = runs.find((item) => item.status === "running");
  const activeRunRef = useRef(activeRun);
  activeRunRef.current = activeRun;
  const applyRunEvent = useCallback((id, event) => {
    const record = JSON.parse(event.data);
    setRuns((current) => current.map((item) => {
      if (item.id !== id) return item;
      const next = { ...item, event_cursor: record.id };
      if (record.type === "agent") {
        const log = item.agent_log || [];
        next.agent_log = log.some((entry) => entry.id === record.id) ? log : [...log, record].slice(-500);
        next.agents = { ...item.agents, [record.agent]: {
          ...item.agents?.[record.agent], status: record.status, action: record.action,
          journey: record.journey, ts: record.ts,
        } };
      } else if (record.type === "progress") next.progress = record.progress;
      else if (record.type === "run") {
        next.status = record.status;
        if (record.error) next.error = record.error;
      }
      return next;
    }));
    return record;
  }, []);
  useEffect(() => {
    const active = activeRunRef.current;
    if (!active?.id) return;
    const source = new EventSource(`/api/runs/${encodeURIComponent(active.id)}/events?after=${active.event_cursor || 0}`);
    source.addEventListener("agent", (event) => applyRunEvent(active.id, event));
    source.addEventListener("progress", (event) => applyRunEvent(active.id, event));
    source.addEventListener("run", (event) => {
      const record = applyRunEvent(active.id, event);
      if (record.status !== "running") load();
    });
    const poll = window.setInterval(async () => {
      try {
        const snapshot = await api(`/api/runs/${encodeURIComponent(active.id)}`);
        setRuns((current) => current.map((item) => item.id === active.id ? snapshot : item));
        setOffline(false);
        if (snapshot.status !== "running") load();
      } catch {
        setOffline(true);
      }
    }, 2500);
    return () => { source.close(); window.clearInterval(poll); };
  }, [activeRun?.id, applyRunEvent, load]);
  useEffect(() => {
    if (run?.target_url) {
      setUrlInput(run.target_url);
      setCrawlEnabled(!!run.crawl);
      setMaxPages(run.max_pages || 5);
      setMaxDepth(run.max_depth || 1);
    }
  }, [run?.id, run?.target_url, run?.crawl, run?.max_pages, run?.max_depth]);
  const latest = (v) => runs.find((r) => r.version === v && r.status === "done");
  const [v1, v2] = [latest("v1"), latest("v2")];
  const wasRunning = useRef(false);
  useEffect(() => {
    if (run?.status === "running") wasRunning.current = run.id;
    else if (run && wasRunning.current === run.id) { wasRunning.current = false; run.status === "done" && toast(`Run complete: ${run.findings.length} findings`); }
  }, [run?.status, run?.id]); // eslint-disable-line

  const startRun = async (version) => {
    try {
      const r = await post("/api/runs", { version });
      setVer(version); setRunId(r.id); go("overview"); await load();
      toast(`Started test on ${version}`);
    } catch { toast("Could not start the run. Is the API running?", "err"); }
  };
  const startUrlRun = async (url, crawlOptions = {}) => {
    try {
      const r = await post("/api/runs", { url, ...crawlOptions });
      setRunId(r.id); go("overview"); await load();
      toast("Started website UX audit");
    } catch (error) { toast(error instanceof Error ? error.message : "Could not start the audit.", "err"); }
  };
  const review = async (f, status) => {
    setRuns((rs) => rs.map((r) => r.id !== runId ? r : { ...r, findings: r.findings.map((x) => x.id === f.id ? { ...x, status } : x) }));
    try { await post(`/api/runs/${runId}/findings/${encodeURIComponent(f.id)}`, { status }, "PATCH"); toast(status === "accepted" ? "Accepted for Jira" : status === "rejected" ? "Rejected" : status === "false_positive" ? "Marked as false positive" : "Reset to review"); }
    catch { toast("Could not save that change", "err"); load(); }
  };
  const bulkAccept = async () => {
    const todo = run.findings.filter((f) => f.severity >= 3 && f.status === "pending");
    if (!todo.length) return toast("No pending Critical or High findings");
    setRuns((rs) => rs.map((r) => r.id !== runId ? r : { ...r, findings: r.findings.map((x) => todo.includes(x) ? { ...x, status: "accepted" } : x) }));
    await Promise.all(todo.map((f) => post(`/api/runs/${runId}/findings/${encodeURIComponent(f.id)}`, { status: "accepted" }, "PATCH")));
    toast(`Accepted ${todo.length} findings`);
  };
  const exportCsv = (acceptedOnly) => {
    const n = acceptedOnly ? run.findings.filter((f) => f.status === "accepted").length : run.findings.filter((f) => !["rejected", "false_positive"].includes(f.status)).length;
    if (!n) return toast("Accept at least one finding first", "err");
    const a = document.createElement("a");
    a.href = `/api/runs/${runId}/jira.csv${acceptedOnly ? "?accepted_only=true" : ""}`; a.download = `personalens-${run.version}-${runId}.csv`; a.click();
    toast(`Exported ${n} issues as Jira CSV`);
  };
  const openFinding = (id, rid) => { if (rid) setRunId(rid); setSel(id); };
  const openSession = (persona, journey) => { setSession({ persona, journey }); go("journeys"); };

  const nav = NAV.find((n) => n.id === view);
  const done = run?.status === "done";
  const m = metrics(run);
  const needsRun = !done && !(run?.status === "running");

  const body = () => {
    if (offline && !runs.length) return (
      <div className="card border-red-200 bg-red-50 p-6 text-[13px] text-sev-crit" role="alert"><b>Can't reach the PersonaLens API.</b> Start it with <code className="rounded bg-white px-1.5 py-0.5">uvicorn backend.app.main:app --port 8000</code> and reload.</div>
    );
    if (run?.status === "running" && view !== "agents") return <Progress run={run} personas={personas} openWorkflow={() => go("agents")} />;
    if (run?.status === "failed" && view !== "agents") return (
      <div className="card border-red-200 bg-red-50 p-6 text-[13px] text-sev-crit" role="alert">
        <b>{run.target_url ? "Website audit failed." : "The run failed."}</b> {run.error}
        {run.target_url ? " Review the error above and retry. Change the Application URL only if the target site itself is unavailable." : " Check the error and browser setup, then retry the run."}
      </div>
    );
    if (view === "personas") return <Personas personas={personas} run={done ? run : null} openFinding={(id) => openFinding(id, runId)} />;
    if (view === "compare") return <Compare run={done ? run : null} runs={runs} v1={v1} v2={v2} startRun={startRun} startUrlRun={startUrlRun} running={running} openFinding={openFinding} />;
    if (view === "agents") return <AgentArena run={run} personas={personas} openFinding={(id) => openFinding(id, runId)} />;
    if (view === "overview" || needsRun) return <Overview run={done ? run : null} v1={v1} v2={v2} runs={runs} personas={personas} go={go} selectRun={setRunId} startRun={startRun} openFinding={openFinding} openSession={openSession} />;
    if (view === "journeys") return <Journeys run={run} sel={session} setSel={setSession} openFinding={openFinding} />;
    if (view === "findings") return <Findings run={run} setSel={setSel} bulkAccept={bulkAccept} exportCsv={exportCsv} />;
    return null;
  };

  const Side = (isCollapsed, showCollapseControl) => (
    <div className="flex h-full flex-col">
      <div className={`flex pb-6 pt-5 ${isCollapsed ? "flex-col items-center gap-3 px-3" : "items-center justify-between gap-3 px-5"}`}>
        <div className={`flex items-center ${isCollapsed ? "" : "gap-3"}`}>
          <Logo size={34} />
          {!isCollapsed && <div><div className="text-[15px] font-semibold leading-tight text-white">PersonaLens</div><div className="text-xs text-slate-400">UX intelligence</div></div>}
        </div>
        {showCollapseControl && (
          <button type="button" className="btn-ghost h-8 w-8 !px-0" aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed} aria-controls="main-navigation-desktop" title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setSidebarCollapsed((value) => !value)}>
            <Icon n="back" size={15} className={isCollapsed ? "rotate-180" : ""} />
          </button>
        )}
      </div>
      <nav id={showCollapseControl ? "main-navigation-desktop" : "main-navigation-mobile"} aria-label="Main" className="space-y-0.5 px-3">
        {NAV.map((n) => {
          const on = view === n.id;
          const badge = n.id === "findings" && done ? run.findings.length : null;
          return (
            <button key={n.id} onClick={() => go(n.id)} aria-label={n.label} title={isCollapsed ? n.label : undefined}
              aria-current={on ? "page" : undefined}
              className={`flex h-10 w-full items-center rounded-lg text-[14px] font-medium transition ${isCollapsed ? "justify-center px-0" : "gap-3 px-3"} ${on ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}>
              <span className="relative grid place-items-center">
                <Icon n={n.icon} size={17} className={on ? "text-indigo-300" : ""} />
                {badge != null && isCollapsed && <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-indigo-400 px-1 text-[9px] font-semibold num text-white">{badge}</span>}
              </span>
              {!isCollapsed && <span className="truncate">{n.label}</span>}
              {badge != null && !isCollapsed && <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold num text-slate-200">{badge}</span>}
            </button>
          );
        })}
      </nav>
      {!isCollapsed && <div className="mt-auto space-y-3 p-4">
        <div className="rounded-xl border border-nav-line bg-nav-2 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Target application</div>
          {run?.target_url ? (
            <a href={run.target_url} target="_blank" rel="noreferrer" title={run.target_url} className="mt-1 block truncate text-[13px] font-semibold text-white hover:underline">{run.target_url}</a>
          ) : (
            <>
              <div className="mt-1 truncate text-[14px] font-semibold text-white">Meridian demo</div>
              <div className="mt-2 flex gap-2">
                {["v1", "v2"].map((v) => (
                  <a key={v} href={`/demo/${v}/signup`} target="_blank" rel="noreferrer" className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-nav-line py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/5">Open {v}<Icon n="external" size={11} /></a>
                ))}
              </div>
            </>
          )}
        </div>
        <p className="px-1 text-[11px] leading-snug text-slate-500">Playwright · Chromium · LangGraph · {personas.length || 5} personas</p>
      </div>}
    </div>
  );

  return (
    <div className={`min-h-screen transition-[padding] duration-200 ${sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[248px]"}`}>
      <aside className={`fixed inset-y-0 left-0 z-30 hidden bg-nav transition-[width] duration-200 lg:block ${sidebarCollapsed ? "w-[72px]" : "w-[248px]"}`}>
        {Side(sidebarCollapsed, true)}
      </aside>
      {menu && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/50" onClick={() => setMenu(false)} /><aside className="absolute inset-y-0 left-0 w-[260px] bg-nav">{Side(false, false)}</aside></div>}

      <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 lg:px-8">
          <button className="btn-ghost h-9 w-9 !px-0 lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><Icon n="menu" size={17} /></button>
          <div className="min-w-0 mr-auto">
            <h1 className="text-[17px] font-semibold leading-tight tracking-tight">{nav.title}</h1>
            {done && <p className="max-w-[48vw] truncate text-xs text-ink-3">{run.target_url ? run.target_url : `${run.version === "v1" ? "Current build" : "Remediated build"} (${run.version})`} · {fmtTime(run.created)} · {run.target_url ? `${run.target_pages?.length || 1} pages · ` : ""}{m.sessions} sessions</p>}
          </div>
          <label className="flex items-center gap-2 text-[12px] text-ink-3">
            <span className="hidden sm:inline">Theme</span>
            <select aria-label="Theme" value={theme} onChange={(event) => setTheme(event.target.value)} className="h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] font-medium text-ink">
              <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
            </select>
          </label>
          {runs.length > 0 && (
            <label className="flex items-center gap-2 text-[13px] text-ink-3">
              <span className="hidden sm:inline">Run</span>
              <select value={runId || ""} onChange={(e) => { setRunId(e.target.value); setSel(null); }} className="h-9 max-w-[250px] rounded-lg border border-line bg-white px-2.5 text-[13px] font-medium text-ink">
                {runs.map((r) => <option key={r.id} value={r.id}>{r.target_url ? r.target_url : r.version} · {fmtTime(r.created)}{r.status === "done" ? ` · ${r.findings.length} findings` : ` · ${r.status}`}</option>)}
              </select>
            </label>
          )}
          {!run?.target_url && view !== "personas" && <>
            <Segmented label="Demo build" value={ver} onChange={setVer} options={[{ value: "v1", label: "v1 · Current" }, { value: "v2", label: "v2 · Fixed" }]} />
            <button className="btn-primary" disabled={running} onClick={() => startRun(ver)}>
              {running ? <><span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />Testing…</> : <><Icon n="play" size={13} />Run demo</>}
            </button>
          </>}
          {done && <button className="btn-ghost hidden md:inline-flex" onClick={() => exportCsv(false)}><Icon n="download" size={14} />Jira CSV</button>}
          {done && <a className="btn-ghost" href={`/api/runs/${encodeURIComponent(run.id)}/report.pdf`}><Icon n="download" size={14} />PDF report</a>}
        </div>
        {view !== "personas" && <form className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-2.5 lg:px-8" onSubmit={(event) => { event.preventDefault(); startUrlRun(urlInput.trim(), { crawl: crawlEnabled, max_pages: maxPages, max_depth: maxDepth }); }}>
          <label htmlFor="application-url" className="hidden shrink-0 text-[12px] font-medium text-ink-3 sm:block">Application URL</label>
          <input id="application-url" aria-label="Application URL" type="url" required value={urlInput} onChange={(event) => setUrlInput(event.target.value)}
            placeholder="https://your-application.com" className="h-9 min-w-[220px] flex-1 rounded-lg border border-line bg-white px-3 text-[13px] text-ink placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100" />
          <label className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line px-2.5 text-[12px] text-ink-2">
            <input type="checkbox" checked={crawlEnabled} onChange={(event) => setCrawlEnabled(event.target.checked)} disabled={running} />
            Crawl same-origin pages
          </label>
          {crawlEnabled && <>
            <label className="flex h-9 items-center gap-1.5 text-[12px] text-ink-3">Pages
              <select value={maxPages} onChange={(event) => setMaxPages(Number(event.target.value))} disabled={running} className="h-9 rounded-lg border border-line bg-white px-2 text-[12px] font-medium text-ink">
                {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="flex h-9 items-center gap-1.5 text-[12px] text-ink-3">Depth
              <select value={maxDepth} onChange={(event) => setMaxDepth(Number(event.target.value))} disabled={running} className="h-9 rounded-lg border border-line bg-white px-2 text-[12px] font-medium text-ink">
                {[1, 2].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </>}
          <button className="btn-primary h-9 shrink-0" disabled={running || !urlInput.trim()} type="submit"><Icon n="play" size={13} />Analyze URL</button>
        </form>}
      </header>

      <main className="mx-auto max-w-[1360px] px-5 py-6 lg:px-8">{body()}</main>
      {sel && done && <Drawer run={run} list={run.findings} selId={sel} setSel={setSel} review={review} />}
    </div>
  );
}

export default function App() {
  return <ToastHost><Shell /></ToastHost>;
}
