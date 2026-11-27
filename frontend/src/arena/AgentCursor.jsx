export default function AgentCursor({ phase = 0 }) {
  const animationDelay = `${-((phase % 5) * 0.44)}s`;

  return (
    <span
      className="agent-cursor-stage"
      role="img"
      aria-label="Illustrative cursor animation during agent work; it does not show real mouse input."
      title="Illustrative cursor, not actual browser pointer data"
    >
      <span className="agent-cursor-toolbar" />
      <span className="agent-cursor-row agent-cursor-row-short" />
      <span className="agent-cursor-row agent-cursor-row-long" />
      <span className="agent-cursor-focus" />
      <svg
        className="agent-cursor-pointer"
        style={{ animationDelay }}
        viewBox="0 0 16 22"
        aria-hidden="true"
      >
        <path d="M1 1v16l4-4 3 6 2-1.2-3-6h6L1 1z" />
      </svg>
    </span>
  );
}
