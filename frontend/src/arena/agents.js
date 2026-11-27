const AGENTS = [
  { id: "first_time", name: "First-time visitor", role: "Checks first-use clarity, trust, and labels", kind: "browser" },
  { id: "elderly", name: "Large-target reviewer", role: "Checks readability and comfortable touch targets", kind: "browser" },
  { id: "low_vision", name: "Low-vision navigator", role: "Checks contrast, reflow, and keyboard access", kind: "browser" },
  { id: "non_native", name: "Plain-language reviewer", role: "Checks idioms, jargon, and instructions", kind: "browser" },
  { id: "power", name: "Fast-path reviewer", role: "Finds avoidable steps and keyboard friction", kind: "browser" },
  { id: "narrator", name: "Persona insight writer", role: "Turns observed friction into user reactions", kind: "llm" },
  { id: "analyst", name: "UX findings analyst", role: "Prioritizes evidence and recommends fixes", kind: "llm" },
  { id: "crawler", name: "Site discovery", role: "Finds same-origin pages within the crawl limits", kind: "system" },
];

export const mergeAgents = (personas = [], includeCrawler = false) =>
  AGENTS.filter((agent) => agent.id !== "crawler" || includeCrawler).map((agent) => {
    const persona = personas.find((item) => item.id === agent.id);
    return {
      ...agent,
      name: persona ? `${persona.name.split(",")[0].trim()} — ${agent.name}` : agent.name,
      bio: persona?.bio || "",
      goal: persona?.goal || "",
    };
  });

export const STATUS_LABEL = { waiting: "Waiting", working: "Working", completed: "Complete" };
