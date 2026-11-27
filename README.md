# PersonaLens – AI Persona-Based UX Testing Agent

For the formal project abstract, architecture, end-to-end workflow, and solution scope, see [SOLUTION.md](./SOLUTION.md).

Five distinct personas (first-time, elderly, low-vision, non-native, power user) use Playwright to audit a supplied public website or three demo journeys (sign-up, checkout, contact form). PersonaLens records screenshots, evidence-backed accessibility and usability checks, and actionable reports that a UX lead can triage and export to Jira CSV.
Stack: React + Vite + Tailwind, Python FastAPI, Playwright, LangGraph orchestration, optional OpenAI SDK narration (OpenAI or Azure OpenAI).

## Run

### Windows PowerShell

CI uses Python 3.12. To avoid a local Python 3.14 environment trying to compile `greenlet`, use a separate
Python 3.12 virtual environment. These commands do not require activating it or changing PowerShell's execution policy:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install --upgrade pip
.\.venv312\Scripts\python.exe -m pip install -r backend\requirements.txt pytest httpx
.\.venv312\Scripts\python.exe -m playwright install chromium
Set-Location frontend
npm.cmd install
npm.cmd run build
Set-Location ..
.\.venv312\Scripts\python.exe -m uvicorn backend.app.main:app --port 8000
```

### macOS / Linux

```bash
python3.12 -m venv .venv && source .venv/bin/activate
python -m pip install -r backend/requirements.txt pytest httpx
python -m playwright install chromium
cd frontend && npm install && npm run build && cd ..
cp .env.example .env   # optional: add OpenAI API key/model or Azure OpenAI settings
uvicorn backend.app.main:app --port 8000      # UI + API at http://127.0.0.1:8000
```
Dev mode: run uvicorn as above, then `cd frontend && npm run dev` (http://localhost:5173).

## Layout
- `backend/app/demo.py` – demo app: **v1** has planted issues, **v2** is fixed (before/after comparison)
- `backend/app/personas.py` – persona library (goals, abilities, behaviours)
- `backend/app/agent.py` – LangGraph persona-agent workflow, Playwright journeys, friction + a11y checks, LLM narration, prioritisation
- `backend/app/main.py` – REST API, durable run events, review workflow, Jira/PDF exports
- `frontend/src/App.jsx` – dashboard: heatmap, replay, findings, compare, export

## Extending
Add a persona in `personas.py`; LangGraph creates a parallel browser node for each persona. Add a journey to the demo app in `demo.py` and its ID to `JOURNEY_KEYS` in `agent.py`. Severity = base severity, bumped for personas the issue hurts most.

## Tests and CI
`make test` runs the API, prioritisation and Jira-export tests. GitHub Actions (`.github/workflows/ci.yml`) runs them plus the frontend build.

## Notes
- 5 personas x 3 journeys = 15 browser runs per test; a full run takes roughly a minute.
- Demo runs use 5 personas x 3 journeys = 15 browser sessions. Website runs use one session per persona per page.
- Findings are grouped by journey and page, with observed/expected values, selectors, confidence, relevant criteria, suggested owners, and acceptance criteria where available.
- Run history is stored as JSON in `data/` (or `DATA_DIR`); event history is appended to per-run JSONL sidecars. Use a database for multi-user deployment.
- Agent conversations are stored per run and agent in `chat_<id>.json` sidecars.
- Enter a public `http` or `https` URL to run a read-only audit. Local/private hosts and non-standard ports are blocked. Audits do not activate controls or submit forms, and browser requests are limited to GET/HEAD.
- The URL form can optionally crawl same-origin links, capped at 10 pages and depth 2. External links are not crawled; obvious state-changing paths such as logout/delete are skipped.
- Review findings as accepted, rejected, or false positive. Jira CSV omits rejected and false-positive findings by default; accepted-only export remains available.
- Completed PDFs include crawl scope, evidence, recommendations, suggested ownership, acceptance criteria, screenshots, and the activity log.
- `GET /api/runs/{id}/events` streams incremental `agent`, `progress`, and `run` events using Server-Sent Events.
- `GET` and `POST /api/runs/{id}/agents/{agent_id}/chat` read and continue a run-grounded conversation for one agent. Chat requires the configured OpenAI SDK or Azure OpenAI settings.


## Agentic workflow

LangGraph orchestrates five persona browser nodes in parallel, followed by **Narrator** reactions and the
**Analyst** triage node. Demo sessions each run three journeys; website sessions inspect each selected page.
Optional website crawling adds a visible site-crawler status. Persona page checks are read-only, use reflow-equivalent
viewport widths, and the keyboard persona traverses focusable controls with Tab without activating them.
Set `OPENAI_API_KEY` and `OPENAI_MODEL` to use the OpenAI SDK. Set `OPENAI_BASE_URL` for an OpenAI-compatible
endpoint such as Azure OpenAI's `/openai/v1`; optional `OPENAI_NARRATOR_MODEL` and
`OPENAI_ANALYST_MODEL` overrides. Azure OpenAI remains supported when `OPENAI_API_KEY` is unset; use
`LLM_NARRATOR_DEPLOYMENT` and `LLM_ANALYST_DEPLOYMENT` for separate Azure deployments.

The **Agentic workflow** screen lets users choose an audit role—such as the Low-vision navigator or UX findings
analyst—and discuss evidence and fixes in a separate conversation for that run and agent. Conversation history
persists in a sidecar file. The run-progress screen shows recorded agent states and events, with a clearly labeled illustrative cursor indicator
for agents marked Working; the animation is not actual browser pointer input. The Overview and Persona screens surface the evidence,
criteria, recommendations, ownership, effort, and acceptance checks included in the PDF report.
