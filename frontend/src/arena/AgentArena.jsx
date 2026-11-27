import { useEffect, useMemo, useRef, useState } from "react";
import { api, post } from "../lib.js";
import { mergeAgents } from "./agents.js";
import AgentCursor from "./AgentCursor.jsx";
import { Icon } from "../ui.jsx";

const STATUS_STYLE = {
  working: "bg-brand-50 text-brand-700 ring-brand-200",
  completed: "bg-ok-bg text-ok ring-green-200",
  waiting: "bg-slate-100 text-ink-3 ring-slate-200",
};

const STARTERS = [
  "What should I fix first?",
  "What evidence supports this finding?",
  "How can I verify the fix?",
];

const messageTime = (value) => new Date(value * 1000).toLocaleTimeString([], {
  hour: "numeric",
  minute: "2-digit",
});

export default function AgentArena({ run, personas, openFinding }) {
  const agents = useMemo(() => mergeAgents(personas, !!run?.crawl), [personas, run?.crawl]);
  const [agentId, setAgentId] = useState("analyst");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const threadRef = useRef(null);
  const selected = agents.find((agent) => agent.id === agentId) || agents[0];
  const status = run?.agents?.[selected?.id]?.status || "waiting";
  const runStatusStyle = run?.status === "running" ? STATUS_STYLE.working : run?.status === "done" ? STATUS_STYLE.completed : STATUS_STYLE.waiting;
  const action = run?.agents?.[selected?.id]?.action || "Waiting for a recorded action";
  const progress = run?.progress || { done: 0, total: 0 };
  const percent = progress.total ? Math.round((100 * progress.done) / progress.total) : 0;
  const liveCount = Object.values(run?.agents || {}).filter((agent) => agent.status === "working").length;
  const findings = (run?.findings || []).filter((finding) =>
    selected?.id === "analyst" || selected?.id === "narrator" || selected?.kind === "system"
      ? true
      : finding.personas?.includes(selected?.id));
  const recentEvents = (run?.agent_log || []).filter((event) => event.agent === selected?.id).slice(-5).reverse();

  useEffect(() => {
    if (!agents.some((agent) => agent.id === agentId)) setAgentId(agents[0]?.id || "");
  }, [agents, agentId]);

  useEffect(() => {
    if (!run?.id || !selected?.id) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    setLoadingHistory(true);
    setError("");
    setMessages([]);
    api(`/api/runs/${encodeURIComponent(run.id)}/agents/${encodeURIComponent(selected.id)}/chat`)
      .then((result) => { if (active) setMessages(result.messages || []); })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoadingHistory(false); });
    return () => { active = false; };
  }, [run?.id, selected?.id]);

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [messages, sending]);

  const send = async (event) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !run?.id || !selected?.id || sending) return;
    setSending(true);
    setError("");
    try {
      const result = await post(
        `/api/runs/${encodeURIComponent(run.id)}/agents/${encodeURIComponent(selected.id)}/chat`,
        { message },
      );
      setMessages(result.messages || []);
      setDraft("");
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card overflow-hidden" aria-label="Agentic workflow">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold tracking-tight">Agentic workflow</h2>
            <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${runStatusStyle}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${run?.status === "running" ? "bg-brand-600" : "bg-ok"}`} />
              {run?.status === "running" ? `${liveCount} working` : run?.status === "failed" ? "Run failed" : run ? "Run complete" : "No audit"}
            </span>
          </div>
          <p className="mt-1 truncate text-[13px] text-ink-3">
            {run?.target_url || (run ? `PersonaLens ${run.version} demo` : "Run a website audit to talk through its evidence")}
          </p>
        </div>
        {run && (
          <div className="w-full max-w-56 sm:w-48">
            <div className="mb-1 flex justify-between text-[11px] text-ink-3">
              <span>{run.status === "running" ? "Audit activity" : "Sessions recorded"}</span>
              <span className="num">{progress.done} / {progress.total}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Audit progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-out" style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}
      </header>

      <div className="grid min-h-[680px] xl:grid-cols-[232px_minmax(0,1fr)_280px]">
        <nav aria-label="Select an agent" className="border-b border-line bg-surface/70 p-3 xl:border-b-0 xl:border-r">
          <h3 className="px-2 pb-2 pt-1 text-[12px] font-semibold text-ink-3">Audit team</h3>
          <ul className="space-y-1">
            {agents.map((agent) => {
              const agentStatus = run?.agents?.[agent.id]?.status || "waiting";
              const isSelected = selected?.id === agent.id;
              return (
                <li key={agent.id}>
                  <button type="button" onClick={() => { setAgentId(agent.id); setError(""); }}
                    aria-pressed={isSelected}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${isSelected ? "border-brand-200 bg-white shadow-sm" : "border-transparent hover:bg-white"}`}>
                    <span className="flex items-center gap-2">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${agentStatus === "working" ? "bg-brand-600" : agentStatus === "completed" ? "bg-ok" : "bg-slate-300"}`} />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{agent.name}</span>
                      <span className={`shrink-0 text-[10px] ${agentStatus === "working" ? "font-semibold text-brand-700" : "text-ink-3"}`}>
                        {agentStatus === "working" ? "Working" : agentStatus === "completed" ? "Done" : "Queued"}
                      </span>
                    </span>
                    <span className="mt-1 block pl-4 text-[11px] leading-snug text-ink-3">{agent.role}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section className="flex min-h-[560px] min-w-0 flex-col" aria-label={`${selected?.name || "Agent"} conversation`}>
          <header className="flex items-center gap-3 border-b border-line px-5 py-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
              <Icon n="agents" size={17} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[14px] font-semibold">{selected?.name || "Select an agent"}</h3>
              <p className="truncate text-[12px] text-ink-3">{selected?.role}</p>
            </div>
          </header>

          <div ref={threadRef} className="scroll-y flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
            {!messages.length && !loadingHistory && (
              <div className="mx-auto flex min-h-64 max-w-xl flex-col justify-center">
                <p className="text-[12px] font-medium text-brand-700">Run-grounded assistant</p>
                <h4 className="mt-2 text-xl font-semibold tracking-tight">Work through the evidence with {selected?.name || "your agent"}</h4>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-3">
                  Ask about findings, trade-offs, or how to verify a fix. Replies use this run’s recorded evidence and will say when something is not measured.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {STARTERS.map((starter) => (
                    <button key={starter} type="button" onClick={() => setDraft(starter)}
                      className="rounded-lg border border-line bg-white px-3 py-2 text-left text-[12px] text-ink-2 transition-colors hover:bg-surface">
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {loadingHistory && <p className="text-center text-[12px] text-ink-3">Loading this agent’s conversation…</p>}
            {messages.map((message) => (
              <article key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-xl px-4 py-3 ${message.role === "user" ? "bg-nav text-white" : "border border-line bg-white text-ink shadow-sm"}`}>
                  <div className="mb-1 flex items-center gap-2 text-[11px]">
                    <span className={`font-semibold ${message.role === "user" ? "text-white" : "text-ink"}`}>
                      {message.role === "user" ? "You" : selected?.name}
                    </span>
                    {message.created && <time className={message.role === "user" ? "text-slate-300" : "text-ink-3"}>{messageTime(message.created)}</time>}
                  </div>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{message.content}</p>
                </div>
              </article>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-[12px] text-ink-3" role="status">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
                {selected?.name} is reviewing this run’s evidence
              </div>
            )}
          </div>

          {error && (
            <div className="mx-4 mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-sev-crit" role="alert">
              {error}
            </div>
          )}
          <form onSubmit={send} className="border-t border-line bg-white p-3 sm:p-4">
            <label htmlFor="agent-message" className="sr-only">Message {selected?.name || "agent"}</label>
            <div className="flex items-end gap-2 rounded-xl border border-line bg-surface p-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
              <textarea id="agent-message" value={draft} onChange={(event) => setDraft(event.target.value)} rows={2}
                maxLength={2000} disabled={!run || sending} placeholder="Ask about a problem or possible fix"
                className="max-h-36 min-h-12 flex-1 resize-y bg-transparent px-2 py-1.5 text-[13px] text-ink placeholder:text-ink-3 focus:outline-none disabled:cursor-not-allowed" />
              <button type="submit" className="btn-primary h-9 w-9 !px-0" aria-label="Send message" disabled={!run || sending || !draft.trim()}>
                <Icon n="arrow" size={15} />
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[10px] text-ink-3">Grounded in this run · 2,000 characters maximum</p>
          </form>
        </section>

        <aside className="border-t border-line bg-surface/50 p-4 xl:border-l xl:border-t-0" aria-label="Agent run context">
          <h3 className="text-[13px] font-semibold">Current assignment</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-3">{selected?.role}</p>
          <div className="mt-3 rounded-lg border border-line bg-white p-3">
            <div className="flex items-center gap-2 text-[12px] font-medium text-ink-2">
              <span className={`h-2 w-2 rounded-full ${status === "working" ? "bg-brand-600" : status === "completed" ? "bg-ok" : "bg-slate-300"}`} />
              {status === "working" ? "Working now" : status === "completed" ? "Completed" : "Waiting"}
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-3">{action}</p>
            {status === "working" && (
              <div className="mt-2 flex items-center gap-2">
                <AgentCursor phase={Math.max(0, agents.findIndex((agent) => agent.id === selected?.id))} />
                <span className="text-[10px] text-ink-3">Illustrative cursor · not recorded input</span>
              </div>
            )}
          </div>
          {run?.target_url && <a href={run.target_url} target="_blank" rel="noreferrer" className="mt-3 flex items-start gap-1.5 break-all text-[12px] font-medium text-brand-700 hover:underline"><Icon n="external" size={13} className="mt-0.5 shrink-0" />{run.target_url}</a>}

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="text-[12px] font-semibold">Relevant findings</h4>
              <span className="num text-[11px] text-ink-3">{findings.length}</span>
            </div>
            {findings.length ? (
              <ul className="space-y-2">
                {findings.slice(0, 6).map((finding) => (
                  <li key={finding.id}>
                    <button type="button" onClick={() => openFinding?.(finding.id)}
                      className="w-full rounded-lg border border-line bg-white p-3 text-left transition-colors hover:bg-surface">
                      <span className="block text-[12px] font-semibold leading-snug">{finding.title}</span>
                      <span className="mt-1 block text-[11px] text-ink-3">{finding.page_url || finding.wcag_criterion || "Run finding"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-lg border border-dashed border-line px-3 py-4 text-[12px] leading-relaxed text-ink-3">Findings linked to this agent will appear here after the audit records them.</p>}
          </div>

          <div className="mt-5">
            <h4 className="mb-2 text-[12px] font-semibold">Recent agent activity</h4>
            {recentEvents.length ? (
              <ol className="space-y-2 border-l border-line pl-3">
                {recentEvents.map((event) => (
                  <li key={event.id} className="relative text-[11px] leading-relaxed text-ink-2">
                    <span className="absolute -left-[17px] top-1.5 h-2 w-2 rounded-full bg-brand-500" />
                    <time className="block text-[10px] text-ink-3">{messageTime(event.ts)}</time>
                    {event.action}
                  </li>
                ))}
              </ol>
            ) : <p className="text-[11px] text-ink-3">No activity recorded for this agent yet.</p>}
          </div>
        </aside>
      </div>
    </section>
  );
}
