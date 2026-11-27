# PersonaLens Application Overview

## What PersonaLens does

PersonaLens is a persona-driven UX and accessibility testing application. It runs a set of simulated users through either:

1. The bundled **Meridian demo application**, which contains three form journeys and two versions:
   - **v1** is deliberately designed with UX and accessibility problems.
   - **v2** is the remediated version used for a before/after comparison.
2. A user-supplied **public website URL**, which the personas inspect using read-only browser audits. The audit can optionally discover and inspect additional same-origin pages.

The application uses real Chromium browser sessions controlled by Playwright. It records screenshots and step-by-step outcomes, checks pages against persona-specific usability heuristics, combines related findings, prioritises the results, and gives a UX lead a place to review and export them.

It is a testing aid, not a human usability study or a formal WCAG conformance certification. Findings combine measured browser evidence with heuristics such as plain-language wording and form length; reviewers should validate recommendations in context.

## Main capabilities

- Run the five personas against the three Meridian demo journeys, or audit a public website.
- Optionally crawl same-origin links before auditing a website. The crawl is bounded to at most 10 pages and depth 2; the UI offers page caps of 3, 5, 8, or 10 and depth 1 or 2.
- See per-persona and per-journey completion, friction, screenshots, and a live record of agent activity.
- Review evidence-backed findings, including severity, affected personas, selectors, observed and expected results, confidence, applicable criteria, a suggested fix, and implementation guidance where available.
- Accept, reject, or mark a finding as a false positive; export Jira-compatible CSV and a PDF report.
- Compare demo v1 with v2, or compare successive completed audits of the same website URL.

## The personas

Each persona has explicit browser settings and thresholds. These are operational test profiles, not claims that one profile represents every person in a group.

| Persona | Profile and goal | Checks that shape the profile |
|---|---|---|
| **Maya — first-time user** (`first_time`) | New to online sign-ups, reads carefully, and is concerned about trust. Goal: create an account without help. | 12 px minimum readable text; 24 px target; 4.5:1 contrast; flags jargon; up to 5 fields. |
| **Harold — older adult** (`elderly`) | Retired, with small text and small targets described as difficult. Goal: create an account. | 16 px text; 44 px target; 4.5:1 contrast; 1.25× zoom-equivalent viewport; up to 4 fields. |
| **Priya — low-vision user** (`low_vision`) | Uses 200% zoom and keyboard navigation. Goal: create an account using only the keyboard. | 16 px text; 44 px target; 7:1 contrast; 2× zoom-equivalent viewport; keyboard traversal; up to 5 fields. |
| **Luca — non-native English speaker** (`non_native`) | Fluent in two languages, but can struggle with idioms and jargon. Goal: create an account. | Flags jargon and idioms; 12 px text; 24 px target; 4.5:1 contrast; up to 5 fields. |
| **Dev — power user** (`power`) | Impatient, tabs through forms, and abandons unnecessary steps. Goal: sign up quickly. | Keyboard traversal; 11 px text; 24 px target; 4.5:1 contrast; up to 3 fields. |

For browser viewport sizing, PersonaLens uses a zoom-equivalent width based on a 1100 CSS-pixel reference width and the persona's zoom factor, with a 320 px minimum.

## Agents and orchestration

LangGraph coordinates the work. The five browser persona nodes start in parallel; each persona then works through its assigned journeys/pages. Narration, aggregation, and analysis follow.

| Agent | Kind | Responsibility |
|---|---|---|
| **Maya, Harold, Priya, Luca, Dev** | Browser persona agents | Each runs Chromium through all three demo journeys, or audits each selected website page using that persona's viewport and checks. |
| **Narrator** | Optional LLM helper | Produces first-person persona reactions for findings. When an LLM is not configured or available, built-in persona/category text is used instead. |
| **Analyst** | Optional LLM helper | Writes a short triage summary after findings are combined. A deterministic summary is used when an LLM is unavailable. |
| **Site crawler** | Conditional system agent | When website crawling is enabled, discovers bounded same-origin pages before the persona audits begin. It is not part of demo runs. |

LLM support is optional for the main test flow. The application supports the OpenAI SDK and Azure OpenAI configuration. The Agentic workflow screen provides a separate, run-grounded conversation for each selected agent; generating replies requires a configured LLM.

### What happens during a run

1. The frontend creates a run and receives a run ID. The backend records the initial status, progress counters, and agent roster.
2. For a website run with crawling enabled, the crawler discovers pages within the configured origin, depth, and page cap. Unsupported or unsafe crawl destinations are skipped or rejected.
3. LangGraph fans out work to the five browser persona nodes.
   - In a demo run, each persona visits **sign-up**, **checkout**, and **contact form** on the selected demo version. This is 15 persona/journey sessions in total.
   - In a website run, each persona audits each selected page. One page means five persona/page audits.
4. The browsers inspect the page and record screenshots and step records. Demo sessions fill and submit the bundled test forms to observe their behavior. Website audits remain read-only: they do not activate controls or submit forms, and browser requests are limited to GET/HEAD. Keyboard checks traverse focus with Tab without activating controls.
5. Checks identify possible friction, such as missing field names, small text or targets, low contrast, non-semantic controls, difficult wording, long forms, unclear errors, missing image alternatives, missing page title/language, or keyboard reachability issues.
6. Each finding is associated with evidence and recommendations. Related findings are grouped by journey/type and, for website runs, page. Severity is retained at the highest observed level, affected personas and evidence are combined, and the result is prioritised by severity and persona impact.
7. Narrator reactions are attached where applicable. The Analyst produces a triage summary.
8. The backend marks the run complete or failed and saves the result. The UI refreshes its report and exposes the review and export actions.

The frontend receives incremental `agent`, `progress`, and `run` events using Server-Sent Events, and also polls the run state while work is active. The event log is persisted so Agentic workflow can show recorded activity after completion or a server restart.

## User interface

The React application has a persistent, collapsible navigation rail on wide screens; its collapsed state is restored after reload. Smaller screens use a menu button and expanded overlay navigation. The header includes the current view title, a run selector, and run/export actions. Below the header, a shared form accepts an Application URL and can enable same-origin crawling.

For a screen-by-screen reference to the current controls, layouts, interaction states, and accessibility behavior, see [UI_DETAILS.md](./UI_DETAILS.md).

### Global controls

- **Run selector:** switch between saved runs and see their date, status, target/version, and finding count.
- **Demo build selector:** choose v1 (current/problematic) or v2 (remediated), then select **Run demo**.
- **Application URL:** enter a public HTTP or HTTPS website and choose **Analyze URL**.
- **Crawl same-origin pages:** opt into bounded discovery; configure page limit and depth when enabled.
- **Jira CSV** and **PDF report:** download exports for a completed run.
- **Toast notifications:** show success and error messages for actions.

### Navigation views

1. **Overview**
   - Before a run, introduces persona testing and offers a baseline run.
   - For demo runs, shows the suggested baseline → triage → re-test → compare workflow.
   - Presents experience score, journey completion, scored findings, pending findings, and triage progress.
   - Shows a persona-by-journey outcome grid. Each session is marked completed, completed with friction, or abandoned; each bar segment represents a step.
   - Summarises findings by severity and category and lists the highest-priority findings.
   - For website runs, shows the audited URL, report summary, score, findings, evidence, and implementation guidance, with links to triage and agent discussions.
2. **Session replay**
   - Provides a session picker grouped by journey/page, with persona and completion indicators.
   - Displays the actual recorded screenshot, persona goal, completion status, step controls, and a session timeline.
   - Includes previous/play/next controls, clickable step markers, and keyboard shortcuts: Left/Right for steps and Space to play/pause.
   - Lists findings that affected the selected persona on that journey/page.
3. **Findings**
   - Filters by text, severity, journey/page, and review status.
   - Shows severity, title/category, journey or page, affected personas, and status in a list.
   - Opens a detail drawer with screenshot evidence, why the issue matters, observed/expected evidence, selectors and measurements where present, confidence, criterion, recommended fix, suggested owner, effort, acceptance criteria, and persona reactions.
   - Supports accept, reject, false-positive, and reset actions; Critical/High findings can be bulk accepted.
   - Drawer shortcuts: `a` accept, `r` reject, `j` next, `k` previous, `Esc` close.
   - Provides accepted-only Jira export.
4. **Before / after**
   - For demo runs, compares completed v1 and v2 runs: score, completion, findings, critical findings, per-journey counts, screenshots, resolved categories, and findings remaining in v2.
   - For website runs, compares the selected audit with the nearest other completed audit of the same URL. It reports findings no longer detected and findings introduced, plus metric changes.
5. **Agentic workflow**
   - Lets the user select a task-based role (for example, Low-vision navigator or UX findings analyst) and chat about the selected run's evidence.
   - Shows agent status, assignment, relevant findings, and recent recorded activity alongside the conversation.
   - Conversations are separate by run and agent, persisted by the backend, and require a configured LLM for new replies.
   - Run progress is sourced from backend events. Agents marked **Working** show a clearly illustrative cursor animation; browser pointer coordinates are not recorded.
6. **Personas**
   - Displays each persona's profile, goal, readable-text threshold, target size, contrast requirement, zoom-equivalent width, and keyboard-only setting.
   - For a selected completed run, also shows that persona's completion and issue counts.

### Shared interface components and accessibility

The frontend uses reusable components for icons and logo, persona avatars, severity badges, review-status pills, score rings, before/after deltas, segmented controls, filter chips, section cards, empty states, screenshot crops, and toast notifications. The visual system uses Inter, Tailwind CSS, compact cards, severity/status colors, and responsive layouts.

The UI includes semantic navigation and dialog roles, accessible labels on key controls, visible keyboard focus, live status regions for progress/toasts, and reduced-motion CSS for users who request it. Some pages also provide explicit keyboard shortcuts as described above.

## Findings, severity, and score

Finding categories currently include:

- Form labels / accessible names
- Legibility and colour contrast
- Interactive semantics and target size
- Keyboard order and reachability
- Image alternatives
- Plain-language jargon
- Form length / too many steps
- Unclear validation errors
- Missing page title or primary page language

Severity runs from **Low (1)** through **Medium (2)** and **High (3)** to **Critical (4)**. Some checks use WCAG 2.2 criteria; others are explicitly persona or plain-language heuristics. The finding detail and report identify the relevant criterion or heuristic, evidence, and confidence when available. They should not be read as a claim that the whole site passed or failed WCAG.

The experience score is a severity-weighted summary on a 0–100 scale. The UI applies weights of 1, 3, 6, and 10 for severity levels 1–4, then normalizes the accumulated penalty against the worst case for the run: 11 check opportunities per website page or 9 per demo journey, each at Critical severity. False-positive findings do not count toward the score; rejected findings still count. It is a product-level comparison aid, not a standards-based accessibility score.

Finding review status is one of:

- **To review / pending**
- **Accepted**
- **Rejected**
- **False positive**

The default Jira CSV excludes rejected and false-positive findings; accepted-only CSV export is also available.

## Reports and stored data

- **Jira CSV:** includes a summary, issue type/priority, labels, description, page URL, evidence, suggested owner, effort, and acceptance criteria.
- **PDF report:** includes run metadata, executive summary, crawl scope when relevant, score and session totals, findings and evidence, recommendations, persona impact/reactions, screenshots where available, and the activity log.
- **Run history:** JSON files under `data/` by default, or under the configured `DATA_DIR`.
- **Screenshots:** stored under `data/shots/<run_id>/` (or the matching data directory), with filenames identifying the journey/page, persona, and step.
- **Agent events:** appended to per-run JSONL sidecars; the latest 500 activity events are retained in the in-memory run log.
- **Agent conversations:** when used through the API, stored in per-run chat JSON files.

The current storage is file-based and intended for a single-user/local deployment. It is not a multi-user database or a concurrency-safe shared service.

## API and implementation map

The FastAPI backend serves the REST API, demo pages, screenshots, and (after a frontend build) the static frontend.

| Path | Responsibility |
|---|---|
| `backend/app/main.py` | API routes, run creation/status, event streaming, persistence, review updates, CSV and PDF exports. |
| `backend/app/agent.py` | Public URL validation, optional crawling, browser audits, checks, finding aggregation, Narrator/Analyst calls, and LangGraph workflow. |
| `backend/app/personas.py` | Persona profiles and the Narrator/Analyst agent roster. |
| `backend/app/demo.py` | Meridian v1/v2 demo pages and the sign-up, checkout, and contact form journeys. |
| `backend/app/pdf_report.py` | PDF report generation. |
| `frontend/src/App.jsx` | Shared application shell, navigation, run controls, event subscription, and view routing. |
| `frontend/src/views/` | Overview, session replay, findings, comparisons, and persona library screens. |
| `frontend/src/arena/` | Task-based agent selector, run-grounded chat, and recorded activity context. |
| `frontend/src/ui.jsx` and `frontend/src/lib.js` | Shared visual components, labels, severity definitions, API helpers, and metric calculations. |

Key API routes include:

- `GET /api/personas`
- `POST /api/runs`
- `GET /api/runs` and `GET /api/runs/{id}`
- `GET /api/runs/{id}/events` (Server-Sent Events)
- `PATCH /api/runs/{id}/findings/{finding_id}`
- `GET /api/runs/{id}/jira.csv`
- `GET /api/runs/{id}/report.pdf`
- `GET/POST /api/runs/{id}/agents/{agent_id}/chat` (used by the Agentic workflow screen)

## Running locally

The documented Windows workflow uses Python 3.12 and installs the Python dependencies, Chromium, and frontend packages:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install -r backend\requirements.txt pytest httpx
.\.venv312\Scripts\python.exe -m playwright install chromium
Set-Location frontend
npm.cmd install
npm.cmd run build
Set-Location ..
.\.venv312\Scripts\python.exe -m uvicorn backend.app.main:app --port 8000
```

The UI and API are then served together at `http://127.0.0.1:8000`. For frontend development, run the Vite dev server from `frontend/` while the backend is running.

### Optional LLM configuration

Configure either OpenAI (`OPENAI_API_KEY`, `OPENAI_MODEL`, optional `OPENAI_BASE_URL`) or Azure OpenAI settings in `.env` to enable generated narration, analysis, and agent conversations. Role-specific model/deployment overrides are supported. Without a configured provider, the main audit uses built-in text fallbacks; agent conversation requests are unavailable.

### Safety and operational boundaries

- Website audits accept public HTTP/HTTPS targets; local/private hosts and non-standard ports are blocked.
- Website browsing is read-only and limited to GET/HEAD requests. Forms are not submitted and controls are not activated.
- Optional crawling stays on the starting origin, is page/depth bounded, and skips obvious state-changing paths.
- Demo flows do fill and submit forms, but only on the bundled Meridian demo target.
- The backend requires Playwright's Chromium installation to run browser audits.
- Run records are persisted to files; use a database and appropriate multi-user controls before adapting this application for shared production use.
