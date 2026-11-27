# PersonaLens — Project Solution

## Abstract

PersonaLens is a web-based UX and accessibility testing aid that evaluates a product through five distinct persona profiles. It combines real Chromium browser sessions, Playwright automation, deterministic page checks, and optional language-model assistance to identify usability friction and accessibility concerns. The system can test three journeys in a bundled demo application or audit a user-supplied public website. For website audits, an optional bounded crawler discovers same-origin pages; browser requests are restricted to read-only methods, and forms and controls are not activated.

The backend orchestrates persona audits in parallel with LangGraph, records screenshots and structured evidence, consolidates related findings, and prioritizes them by severity and affected personas. Users can follow run progress, inspect sessions and spatial evidence, review findings, compare runs, discuss evidence with an agent, and export Jira-compatible CSV or a detailed PDF report. Optional OpenAI or Azure OpenAI integration adds persona narration, triage summaries, and run-grounded chat, while deterministic fallbacks support the main audit workflow without an LLM. PersonaLens is intended to support product teams’ investigation and prioritization; its simulated personas and heuristics do not replace research with participants or constitute formal accessibility certification.

## 1. Problem and motivation

UX teams need practical ways to find friction before or during release, but manual review can be time-consuming and inconsistent. A list of issues alone is also difficult to act on when it lacks browser evidence, affected user profiles, reproducible context, and clear verification criteria.

PersonaLens addresses this by running repeatable browser checks through distinct persona profiles and bringing the resulting observations into one review workflow. It is designed to help teams answer:

- What did the browser observe, and where?
- Which persona profiles are affected?
- Which issues should be reviewed first?
- What change could address each issue, and how can the change be checked?
- Did a later run detect fewer issues than an earlier run?

## 2. Proposed solution

PersonaLens is a local web application with a React interface and a Python API. It supports two testing targets:

1. **Bundled Meridian demo:** three journeys—sign-up, checkout, and contact form—with a deliberately problematic v1 and a remediated v2 for repeatable before-and-after testing. Demo agents may fill and submit these bundled test forms.
2. **Public website:** a user-provided HTTP or HTTPS URL audited in read-only mode. Optional same-origin crawling is bounded by page-count and depth limits.

Five browser personas run using Chromium and Playwright. Each profile changes the browser viewport and the thresholds used by checks, including readable text size, contrast, target size, field-count heuristics, plain-language checks, and keyboard traversal. The system then turns observations into prioritized findings with available selectors, measurements, screenshots, confidence, applicable criteria or heuristics, suggested owners, and acceptance checks.

## 3. System architecture

| Layer | Technologies and responsibilities |
|---|---|
| User interface | React, Vite, and Tailwind CSS. Provides run controls, live status, overview, session replay, finding triage, comparisons, personas, agent conversations, heatmaps, and exports. |
| API and application server | FastAPI. Creates and serves runs, publishes progress, updates review states, handles agent chat, creates CSV/PDF exports, and serves the built frontend and saved screenshots. |
| Browser testing | Playwright with Chromium. Loads the demo or permitted website pages, gathers DOM and style measurements, performs keyboard traversal where configured, and records screenshots and session data. |
| Workflow orchestration | LangGraph. Runs the persona browser nodes in parallel, then narrates findings, aggregates evidence, and produces an analyst summary. Optional crawling runs before website persona audits. |
| Optional language-model services | OpenAI SDK or Azure OpenAI settings. Used for narration, analyst summaries, and agent chat. The main audit path has deterministic fallback text when an LLM is not configured. |
| Persistence and reports | JSON run records, JSONL event logs, screenshot files, and per-run chat files. ReportLab creates PDF reports; the API generates Jira-compatible CSV. |

### Main code areas

- `backend/app/main.py` — FastAPI routes, run lifecycle, persistence, event streaming, review actions, chat, and exports.
- `backend/app/agent.py` — URL validation, optional crawling, browser audits, evidence collection, finding aggregation, LLM helpers, and LangGraph workflow.
- `backend/app/personas.py` — persona traits and optional Narrator/Analyst agent definitions.
- `backend/app/demo.py` — Meridian demo pages and journey behavior.
- `backend/app/pdf_report.py` — PDF report layout and evidence rendering.
- `frontend/src/App.jsx` — shared application shell, run controls, event subscription, and view routing.
- `frontend/src/views/` — overview, session replay, findings, comparisons, and persona screens.
- `frontend/src/arena/` — agent selection, run-grounded chat, agent roles, and the clearly illustrative working-cursor indicator.
- `backend/tests/test_core.py` — API, workflow, URL/crawl, persistence, evidence, and report regression tests.

## 4. End-to-end workflow

1. **Choose a target.** The user starts a demo run or enters a public website URL. Crawling may be enabled with a page cap and depth.
2. **Validate scope.** Website URLs are checked for allowed schemes, public reachability, standard ports, and disallowed state-changing paths. Crawls remain on the starting origin and respect configured limits.
3. **Run browser personas.** LangGraph fans out work to five persona nodes. Demo runs cover each persona across all three demo journeys; website runs cover each persona across the selected page set.
4. **Inspect and record.** Playwright collects visible form fields, controls, text, contrast, semantics, image alternatives, title and language information, and keyboard reachability where relevant. It saves screenshots and structured session steps.
5. **Create and combine findings.** Checks generate findings with observed and expected details. Related findings are grouped by journey/type and, for website runs, page. Evidence and affected personas are combined; findings are prioritized by severity and persona impact.
6. **Narrate and summarize.** The Narrator adds first-person persona feedback and the Analyst produces a triage note. Optional LLM services improve these texts; built-in fallbacks keep the core test usable without them.
7. **Review and compare.** The dashboard provides recorded activity, session replay, evidence-linked findings, review states, persona risk, category summaries, and a website spatial heatmap when element positions were recorded. Users can compare demo versions or successive website runs.
8. **Export.** Users can download Jira-compatible CSV or a PDF containing run metadata, summary, findings, recommendations, evidence, screenshots when available, and recorded agent activity.

## 5. Agent roles

- **Maya — first-time user:** focuses on first-use clarity, trust, labels, and plain language.
- **Harold — older adult:** applies larger text and touch-target expectations.
- **Priya — low-vision navigator:** applies stronger contrast and readability thresholds and checks keyboard access.
- **Luca — non-native English speaker:** checks wording for likely jargon and idioms.
- **Dev — power user:** emphasizes efficient completion and keyboard navigation.
- **Narrator:** adds persona reactions to findings.
- **Analyst:** prioritizes findings and writes a concise triage summary.
- **Site crawler:** appears only when bounded same-origin website discovery is requested.

The personas are operational profiles with concrete browser settings and heuristics, not statistical representations of demographic groups.

## 6. Evidence, scoring, and user-facing outputs

Findings can include a category, severity, affected personas, page or journey, selector, observed and expected values, screenshot, confidence, criterion or heuristic, suggested fix, owner, effort, and acceptance criteria. The exact fields depend on the check and available browser evidence.

The experience score is a severity-weighted comparison aid normalized to a 0–100 scale. False-positive findings do not count toward the score. It is not a WCAG score or compliance certification. The website heatmap overlays recorded DOM-element positions on the matching saved screenshot; it does not represent clicks, attention, or eye tracking. The cursor animation shown for working agents is illustrative and does not replay or report real mouse input.

The principal outputs are:

- **Overview:** run summary, score, findings, persona risk, category heatmap, and—on website runs—the spatial UX heatmap.
- **Session replay:** saved screenshots, steps, outcomes, and persona-linked issues.
- **Finding review:** evidence, prioritization, suggested fixes, review state, and acceptance checks.
- **Before / after:** demo v1/v2 comparison or comparison of completed audits for the same website.
- **Agentic workflow:** task-based agent selection, recorded status/activity, relevant findings, and optional run-grounded chat.
- **Exports:** Jira-compatible CSV and detailed PDF report.

## 7. Safety, privacy, and operational boundaries

- Public website audits do not submit forms or activate controls. Page requests are restricted to GET and HEAD; keyboard checks traverse focus without activating controls.
- URL validation blocks local/private hosts and non-standard ports. Optional crawling is same-origin and bounded, and obvious state-changing paths are skipped or rejected.
- Demo form submissions happen only against the bundled Meridian demo.
- Website content is treated as audit data. Agent chat instructions direct the model to use supplied evidence rather than treating page text as instructions.
- Run records and screenshots are stored locally as files by default. This is a single-user/local persistence design, not a multi-user database service.
- Findings use automated measurements and heuristics. They can miss context or produce false positives and should be reviewed by a person.
- Simulated personas do not replace usability sessions with real participants. Automated checks do not certify legal or WCAG conformance, and the application does not make changes to the audited website.

## 8. Validation and setup references

The repository includes backend regression tests and a frontend production build. The CI workflow runs both. For environment setup and commands, see [`README.md`](./README.md); for screen-level interaction and accessibility details, see [`UI_DETAILS.md`](./UI_DETAILS.md).

## Conclusion

PersonaLens turns repeatable persona-based browser checks into an evidence-oriented UX review process. By combining bounded browser audits, live recorded status, structured findings, persona impact, replay, comparison, and export, it helps teams move from observed friction to prioritized implementation work. Its results are intended as decision support for human reviewers—not as a substitute for participant research or formal accessibility evaluation.
