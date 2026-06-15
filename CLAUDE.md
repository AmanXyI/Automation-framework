# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Docker (recommended)
```bash
docker compose up --build
docker compose exec backend alembic upgrade head
docker compose exec backend python seed.py
```

### Local development (without Docker)
```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend
cd frontend
npm install
npm run dev
```

### Database migrations
```bash
# Apply migrations
docker compose exec backend alembic upgrade head

# Create a new migration
docker compose exec backend alembic revision --autogenerate -m "description"
```

### Tests
```bash
# Run all backend tests
cd backend && pytest tests/

# Run a single test
cd backend && pytest tests/test_dsl_parser.py::TestWebKeywords::test_click_button

# Run a test class
cd backend && pytest tests/test_dsl_parser.py::TestApiKeywords
```

## Architecture

### Overview
QA Insight is a full-stack platform for writing, running, and reporting on automated tests. Users author tests either as plain-English DSL steps or raw Pytest code, execute them from the browser, and watch results stream in real time via WebSocket.

### Backend (FastAPI + SQLAlchemy + PostgreSQL)

**Entry point:** `backend/main.py` — mounts six routers under `/api/*` plus a WebSocket at `/ws/execution/{id}`.

**Data model (5 tables):**
- `projects` → `test_suites` → `test_cases` → `test_results`
- `executions` links `projects` + `test_suites` and owns `test_results`
- `TestCase.mode` is either `"dsl"` or `"raw"`; the runner reads `generated_code` for DSL tests and `raw_code` for raw tests

**DSL parser** (`services/dsl_parser.py`): Pure regex pattern matching — no AI. `WEB_PATTERNS` and `API_PATTERNS` are ordered lists of `(compiled_regex, lambda)` pairs. `parse_dsl_to_pytest()` builds a complete Pytest file string including imports and a Playwright fixture (for web/mixed suites). Raises `ValueError` with line number on unrecognized input.

**Test runner** (`services/test_runner.py`): `run_execution()` is an async function that iterates over test cases, writes each to a temp file under `/tmp/qa_insight_runs/{execution_id}/`, invokes `pytest` as a subprocess via `asyncio.create_subprocess_exec`, streams stdout/stderr line-by-line to all registered WebSocket clients, then parses the `pytest-json-report` JSON file to determine pass/fail. WebSocket connections are tracked in a module-level `_ws_connections: dict[int, list]` populated by `ws.py`.

**Execution lifecycle:** `queued → running → passed / failed / partial`. `partial` means some passed and some failed.

**Flaky detection:** After each test run, `_update_flaky_status()` queries the last 30 days of results. A test is marked flaky if it has ≥3 failures AND ≥1 pass in that window.

**Dashboard** (`routers/dashboard.py`): All analytics are computed via SQLAlchemy aggregate queries at request time. Quality score = `(avg_pass_rate × 0.7) + (coverage_pct × 0.3)`.

**API response envelope:** All endpoints return `{"success": True, "data": ...}`.

### Frontend (React 18 + Vite + Tailwind + Recharts + CodeMirror 6)

**Vite dev proxy:** `/api/*` → `http://localhost:8000`, `/ws/*` → `ws://localhost:8000`. All frontend API calls use `axios` with `baseURL: "/api"` (`src/api.js`), so no hardcoded backend URL appears in components.

**Routing** (`App.jsx`):
- `/` — Dashboard (KPIs, charts, flaky analysis)
- `/suites` — TestSuites list
- `/suites/:suiteId` — TestCasesList with bulk-run
- `/suites/:suiteId/test-cases/:testCaseId` — TestEditor (DSL/raw toggle, parse preview, run)
- `/executions` — Executions list
- `/executions/:executionId` — ExecutionDetail with per-test results
- `/executions/:executionId/live` — LiveExecution with WebSocket log stream

**Global project selection:** `projectId` state lives in `App.jsx` and flows down to pages via props. The `Sidebar` component contains the project switcher that calls `setProjectId`.

**WebSocket hook** (`hooks/useWebSocket.js`): Connects to `/ws/execution/{id}`, dispatches `log`, `result`, and `done` message types.

**Test Editor modes:** A DSL/Raw pill toggle switches between an editable DSL input and a CodeMirror editor for raw Pytest code. The **Parse →** button calls `POST /api/test-cases/:id/parse` (or inline preview) to show generated code before saving.

### Key constraints
- The backend runs tests inside Docker as subprocesses; Playwright runs headless Chromium. Outside Docker, `playwright install` must be run manually.
- Temp run directories are created at `/tmp/qa_insight_runs/{execution_id}/` and cleaned up after each execution.
- DSL pattern order matters — more specific patterns (e.g., `Click on button "X"`) must appear before generic ones (`Click on "X"`) in `WEB_PATTERNS`.
