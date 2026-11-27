# PersonaLens UI Details

This document describes the current PersonaLens web interface: its shared shell, navigation, screen content, controls, states, accessibility behavior, and the evidence shown to users. It is intended as a product and implementation reference, not as a guarantee that every audit finding is correct or that a tested site conforms to an accessibility standard.

## Product and interface principles

- **Two audit modes:** test the bundled Meridian demo (v1 or v2), or audit a public website URL.
- **Evidence before explanation:** reports and conversations refer to data recorded by the selected run. Missing measurements or screenshots are identified rather than invented.
- **Real activity only:** run progress is based on recorded backend events and status. An illustrative cursor animation appears only while an agent is marked Working; it is not recorded browser input or a replay.
- **Read-only public-site audits:** public websites are inspected without submitting forms or activating controls. The Meridian demo is the only mode that submits its bundled test forms.
- **Review and retest:** users can triage findings, export accepted work, and compare later runs with earlier results.

## Application shell

### Navigation

On wide screens, a dark navigation rail stays fixed on the left. Use the arrow control at the top of the rail to collapse it to an icon strip or expand it again; the preference is saved in browser storage and restored after a reload. Collapsed navigation icons retain accessible names and hover labels. On smaller screens, the rail is hidden and an **Open menu** button opens a full-width-label overlay. Selecting a destination updates the URL hash and returns the page to the top.

| Navigation label | Hash route | Header title | Purpose |
|---|---|---|---|
| Overview | `#/overview` | Overview | Summary, score, outcomes, and report details |
| Session replay | `#/journeys` | Session replay | Recorded persona sessions, screenshots, and steps |
| Findings | `#/findings` | Findings & triage | Search, filter, inspect, and review issues |
| Before / after | `#/compare` | Before / after | Compare demo versions or two website audits |
| Agentic workflow | `#/agents` | Agentic workflow | Select an audit role and discuss run evidence |
| Personas | `#/personas` | Persona library | Inspect the five simulated user profiles and their results |

The navigation rail also identifies the target application. For demo runs it provides **Open v1** and **Open v2** links; for website runs it links to the audited URL. A small footer identifies Playwright, Chromium, LangGraph, and the persona count.

### Header and run selection

The sticky header contains:

- The current page title and, for completed runs, the selected URL or demo build, run date/time, page count when applicable, and session count.
- A **Run** selector when saved runs exist. Options show the target/build, timestamp, and finding count or run status.
- A demo build selector (**v1 · Current** or **v2 · Fixed**) and **Run demo** button when no website run is selected.
- **Jira CSV** and **PDF report** actions for a completed run. The general CSV action exports findings eligible for the default Jira export; the Findings screen also offers accepted-only export.
- A **Theme** selector with **System**, **Light**, and **Dark** choices. System follows the operating-system preference; the selected mode is saved in browser storage and applied before the first render.

### Application URL and crawl controls

A URL form is displayed below the main header on every screen:

- **Application URL** accepts a required HTTP or HTTPS address.
- **Crawl same-origin pages** enables optional bounded link discovery.
- When enabled, **Pages** can be set to 3, 5, 8, or 10 and **Depth** to 1 or 2.
- **Analyze URL** starts the audit. URL validation, reachability, and safety errors are shown to the user.

The browser audit is read-only. Crawl settings are disabled while a run is active. The crawler stays on the starting origin and has backend page/depth limits.

### Layout and responsive behavior

The content area is centered and capped at 1360 px. At wide widths, the content margin follows the expanded or collapsed rail, and multi-column screens use separate report, replay, or context panels; at smaller widths, these layouts stack. Tables and the persona-by-journey matrix can scroll horizontally when their columns need more room. The screen layouts use responsive Tailwind breakpoints rather than a separate mobile application.

## Screen details

### 1. Overview — Audit report

**No run is available:** an empty state explains that five simulated personas test the product and offers **Run baseline test**.

**Meridian demo run:**

- A four-step workflow presents baseline testing, finding triage, retesting on v2, and comparison.
- Four KPI cards show experience score, open (pending) findings, journey completion, and triage progress. The scored-finding total remains visible alongside the pending count. The score card shows real 30-day history and a prior-run delta when comparable run data exists; no synthetic points are generated.
- **Persona × journey outcomes** lays out each persona against sign-up, checkout, and contact form. Each cell reports completion, completion with friction, or abandonment; its small segments represent recorded steps. Selecting a cell opens that session in replay.
- **Severity and review status** separates severity from triage state, with accepted, rejected, and pending portions per severity.
- **Risk by persona** compares the summed severity weights linked to each persona; selecting a persona opens one of its recorded findings.
- **Category heatmap** maps finding categories against journeys or audited pages. Cell tint and weight use Low 1, Medium 3, High 6, Critical 10; false positives are excluded. Each populated cell opens its recorded finding evidence.
- **Fix these first** lists up to five prioritized findings with suggested owner and estimated effort when recorded, and links to the complete triage view.

**Website run:**

- **Executive summary** shows the audited URL, report summary, pages reviewed, persona sessions, run time, experience score, finding count, and completed sessions. Its supporting dashboard includes the severity/review split, persona risk comparison, an AI-prioritized visual heatmap, category-by-page distribution, and a real 30-day score history when sufficient runs exist.
- **AI-powered UX heatmap** overlays selector-level evidence positions on the matching persona's saved full-page screenshot. Page and persona selectors keep positions aligned with the capture they came from. Hotspot priority uses finding severity and the number of affected personas; selecting a hotspot opens its finding. Findings without precise element positions remain listed but are not assigned invented locations. This is an evidence-location view, not click or attention tracking.
- **Findings and implementation notes** shows each finding's severity, affected personas, page URL, confidence when present, review status, why it matters, suggested change, verification text, observed/expected evidence, selectors or measurements when present, suggested owner, and estimated effort.
- **Discuss with agents** opens the Agentic workflow for run-grounded questions; **Review findings** opens triage.
- If selector-level evidence was not recorded, the report explicitly says so.

### 2. Session replay

The screen has three areas on wide displays:

1. **Session picker:** sessions grouped under demo journey names or a general website-page heading. Each row shows the persona and an outcome marker: green for a smooth completion, gold for completion with friction, or scarlet for abandonment. The outcome text is available to assistive technology.
2. **Recorded capture:** persona name and role, goal, journey/page, completion state, URL, and the screenshot recorded for the selected step.
3. **Timeline and issues:** a step-by-step timeline with recorded actions and notes, plus findings that affected the selected persona on that journey or page.

Controls include previous, play/pause, next, and clickable step markers. Playback advances through recorded steps; it does not replay a live browser or animate a cursor path. Keyboard shortcuts are **Left/Right Arrow** for steps and **Space** to play or pause, except while focus is in an input, select, or text area.

If a session has no steps or the selected step has no screenshot, replay displays an explanatory fallback. If an image cannot be loaded, the timeline remains available. Selecting an issue opens its finding detail.

### 3. Findings & triage

The findings screen provides:

- Text search across finding title, explanation, page URL, observed evidence, and category.
- Severity chips, journey/page selector, and review-status selector.
- A result count, accepted count, and false-positive count.
- **Accept all Critical & High** for pending high-priority items.
- **Export accepted to Jira** for accepted findings.
- Keyboard navigation through the finding detail drawer; rows otherwise follow the run's stored finding order.

Each list row shows severity, title/category, journey or page path, affected persona avatars, and review status. Selecting a row opens a right-side detail drawer containing:

- Severity, status, journey/page, category, and page URL.
- A recorded screenshot when available.
- Why it matters and observed/expected evidence, including selectors, measurements, contrast values, or WCAG criterion when recorded.
- Confidence when available, a recommended fix, suggested owner, estimated effort, and acceptance criteria.
- Persona reactions associated with the finding.
- **Reject**, **Mark false positive**, **Accept**, **Reset**, and **Accept & next** actions, as applicable.

Finding review states are **To review** (`pending`), **Accepted**, **Rejected**, and **False positive**. The drawer supports **A** to accept, **R** to reject, **J/K** to move next/previous, and **Esc** to close. When there are no findings, the screen explains that result instead of showing an empty table.

### 4. Before / after

The comparison adapts to the selected run type.

**Meridian demo:** compares the latest completed v1 and v2 runs. It shows resolved issue count, experience score, completion, total findings, and Critical findings; a per-journey table compares finding and completion counts. It lists remaining v2 findings, resolved categories, and captured first-screen screenshots. A journey selector switches the screenshot pair between sign-up, checkout, and contact form.

**Website:** compares the selected audit with the nearest other completed audit after normalizing `www`, trailing slashes, query strings, and fragments. The pair is ordered chronologically as before and after. It shows recorded page captures, score, persona completion, findings, Critical findings, issues no longer detected, and issues introduced. Finding rows link to the corresponding run's finding. If there is only one completed audit, the page explains that another audit is needed and offers **Run another audit**.

Missing screenshots are reported as missing or unavailable; no replacement capture is fabricated.

### 5. Agentic workflow

The screen combines a task-based agent selector, a conversation, and run context.

**Audit team roles:**

| Role | Assignment |
|---|---|
| Maya — First-time visitor | Checks first-use clarity, trust, and labels |
| Harold — Large-target reviewer | Checks readability and comfortable touch targets |
| Priya — Low-vision navigator | Checks contrast, reflow, and keyboard access |
| Luca — Plain-language reviewer | Checks idioms, jargon, and instructions |
| Dev — Fast-path reviewer | Finds avoidable steps and keyboard friction |
| Persona insight writer | Turns observed friction into user reactions |
| UX findings analyst | Prioritizes evidence and recommends fixes |
| Site discovery | Finds same-origin pages within crawl limits; shown for crawl runs |

Each role has a **Queued**, **Working**, or **Done** indicator derived from the selected run's recorded state. The header shows run status and session progress. A small illustrative cursor animates only for working agents and is explicitly not presented as captured mouse activity.

The central panel is a separate conversation for the selected run and role. It offers starter prompts about prioritization, evidence, and verification; message history; a 2,000-character composer; and a sending state while the backend processes a request. Conversations are persisted separately by run and agent. Replies are instructed to use the selected run's evidence and identify when a claim is not measured. An LLM provider must be configured for new replies; configuration or API errors appear in the panel.

The right context panel shows the role's assignment, current/last recorded action, target URL when present, relevant findings, and up to five recent events for that role. Finding cards open the corresponding detail. With no run selected, the screen explains that a run is required and message controls are disabled.

### 6. Personas — Persona library

Persona cards show each simulated profile's name and role, short profile, goal, and the concrete browser thresholds that drive checks:

- Minimum readable text size.
- Minimum target size.
- Required contrast ratio.
- Zoom-equivalent viewport width, with a tooltip explaining the 1100 CSS px reference divided by the persona zoom factor (320 px minimum).
- Whether the profile traverses the page using the keyboard.

| Persona | Goal | Minimum text | Minimum target | Contrast | Zoom-equivalent width | Keyboard traversal |
|---|---|---:|---:|---:|---:|---|
| Maya — first-time user | Create an account without help | 12 px | 24 px | 4.5:1 | 1100 px | No |
| Harold — older adult | Create an account | 16 px | 44 px | 4.5:1 | 880 px | No |
| Priya — low vision | Create an account with keyboard only | 16 px | 44 px | 7:1 | 550 px | Yes |
| Luca — non-native English | Create an account | 12 px | 24 px | 4.5:1 | 1100 px | No |
| Dev — power user | Sign up in under 30 seconds | 11 px | 24 px | 4.5:1 | 1100 px | Yes |

For a completed run, each card also shows completed journeys/pages and linked finding count, followed by that persona's report. A report item can include severity/status, page URL, explanation, observed/expected evidence, selector details, suggested fix, criterion, acceptance check, confidence, owner, and effort.

Personas are test profiles with explicit limitations and thresholds, not claims that one profile represents every person in a demographic group. They simulate browser behavior; they are not human participants.

## Shared states and feedback

### Active run progress

While a run is active, screens other than Agentic workflow show the shared progress panel. It includes a percentage and session count, active persona/agent statuses, each agent's most recent recorded action, and a short list of the latest recorded events. Working agents also show an illustrative cursor animation, not a replay of actual pointer input. **Watch agents** opens Agentic workflow. Progress is updated from backend Server-Sent Events and periodic run snapshots.

### Failure, offline, and empty states

- A failed run displays its error and retry guidance outside Agentic workflow.
- If the API cannot be reached and there are no saved runs, the app shows a connection alert with the backend start command.
- Empty states explain when no sessions, findings, comparison run, or conversation exists and show an action where one is available.
- The Agentic workflow displays a conversation-history loading message, a sending indicator during a reply request, and an inline error if history or a reply cannot be loaded.
- Success and failure toasts announce actions such as starting a run, saving triage, and exporting a report.

### Exports

- **PDF report** downloads a detailed report for a completed run.
- **Jira CSV** downloads findings eligible under the default export policy.
- **Export accepted to Jira** downloads accepted findings only.
- Findings marked rejected or false positive are omitted from the default CSV; false-positive findings are excluded from the experience score.

### Metric interpretation

- **Experience score** is a severity-weighted 0–100 comparison aid, not a standards-based accessibility score. Severity weights are Low 1, Medium 3, High 6, and Critical 10. The denominator scales by page/journey count and maximum opportunities per page (11 for each website page, 9 for each demo journey), so scores are normalized per page rather than using one fixed total for every run.
- **Completion** is the percentage of recorded persona sessions marked completed.
- **Scored findings** counts non-false-positive findings, including accepted and rejected items. **Open (pending)** counts only findings awaiting review. Triage progress tracks reviewed findings against those still pending.
- Website before/after matching normalizes host `www`, trailing slashes, query strings, and fragments before selecting the nearest comparison run. Resolved or introduced items are then matched by finding ID.

## Visual system and motion

- **Typography:** Inter variable font, compact interface labels, and tabular numerals for scores/counts.
- **Theme:** System, Light, and Dark. Dark mode uses stepped charcoal surfaces and fine borders rather than shadows; finding severity colors are retuned for dark surfaces. Theme choice persists in browser storage.
- **Structure:** the light theme uses white cards on a pale neutral canvas; dark mode uses raised charcoal surfaces. Both retain fine borders and consistent spacing.
- **Navigation:** the rail stays darker than the page canvas, with selected-state highlighting.
- **Accent:** indigo is used for primary actions, focus indicators, links, and active progress. Dark mode uses a lower-glare accent and a light primary button.
- **Status colors:** outcomes use green for completion, gold for friction, and scarlet for abandonment with an icon and label. Finding severity uses a separate scale: slate for Low, amber for Medium, orange for High, and red for Critical.
- **Icons and avatars:** local SVG icons, a small branded mark, and initials-based persona avatars with distinct colors.
- **Motion:** brief page entrance and drawer/toast transitions, progress-width changes, pending-operation spinners, and an illustrative cursor animation for agents marked Working. The cursor is clearly labeled as illustrative, not recorded browser activity.
- **Evidence captures:** source screenshots are never inverted or recolored. Dark mode places them on a neutral mat, slightly reduces glare at rest, and reveals full fidelity on hover or focus.
- **Reduced motion:** the global stylesheet disables animations and transitions when the operating system requests reduced motion.

## Accessibility and keyboard use

- The shell uses landmark elements and named navigation regions.
- Inputs, run selectors, crawl options, buttons, and conversation controls have labels or accessible names.
- Focus-visible controls receive an outline; dialogs and progress/chat status use ARIA roles or live regions.
- Replay and finding review include the keyboard shortcuts described above. Global shortcuts are ignored while the user is typing in an input, select, or text area.
- Screenshots have descriptive alternative text; if an image is unavailable, the UI leaves the accompanying timeline or finding details accessible.
- Reduced-motion preferences are respected by the global stylesheet.

## UI implementation map

| File | UI responsibility |
|---|---|
| `frontend/src/App.jsx` | Application shell, navigation, run selection, global URL form, exports, run progress, and screen routing |
| `frontend/src/arena/AgentArena.jsx` | Agent selection, run-specific chat, relevant findings, and agent activity context |
| `frontend/src/arena/AgentCursor.jsx` | Illustrative cursor animation for agents marked Working; not captured mouse input |
| `frontend/src/arena/agents.js` | Task-based agent labels and role descriptions |
| `frontend/src/views/Overview.jsx` | Demo dashboard and website audit report |
| `frontend/src/views/Journeys.jsx` | Session picker, screenshot replay, timeline, and persona-linked issues |
| `frontend/src/views/Findings.jsx` | Finding list, filters, detail drawer, and triage controls |
| `frontend/src/views/Compare.jsx` | Demo and website before/after comparison |
| `frontend/src/views/Personas.jsx` | Persona profiles, operational thresholds, and per-persona report |
| `frontend/src/ui.jsx` | Shared icons, badges, avatar, score ring, sections, empty states, toasts, keyboard helpers, and screenshot component |
| `frontend/src/lib.js` | API helpers, labels, score/severity calculations, and shared display data |
| `frontend/src/index.css` | Theme tokens, evidence treatment, focus styles, reusable controls, scrollbar, and reduced-motion behavior |

