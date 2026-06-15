# QA Insight

A full-stack automated testing platform. Write tests in plain-English DSL or raw Pytest code, run them from the browser, and watch results stream live. Supports Playwright UI tests, REST API tests, and mixed suites.

---

## Quick Start (Docker)

```bash
git clone <repo-url>
cd qa-insight
docker compose up --build
```

Then apply migrations and seed sample data:

```bash
docker compose exec backend alembic upgrade head
docker compose exec backend python seed.py
```

| Service           | URL                        |
|-------------------|----------------------------|
| Frontend          | http://localhost:5173      |
| Backend API       | http://localhost:8000      |
| API Docs          | http://localhost:8000/docs |
| Live Browser View | http://localhost:6080      |

> **Live Browser View** — the backend runs Playwright tests inside a virtual display (Xvfb). Open port 6080 in your browser to watch tests execute in real time via noVNC.

---

## Local Development (without Docker)

```bash
# Backend
cd backend
pip install -r requirements.txt
playwright install chromium
uvicorn main:app --reload --port 8000

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

> Without Docker, `playwright install` must be run manually. Headed browser tests require a display.

---

## Features

- **Plain-English DSL** — write test steps in English; the parser converts them to Pytest + Playwright/requests code
- **Raw Pytest mode** — drop into a full CodeMirror editor for arbitrary Pytest code
- **Live streaming** — WebSocket streams step-by-step output as tests run
- **Screenshot on failure** — browser state is automatically captured when a UI test fails; visible in Execution Detail
- **Step-level failure tracking** — pinpoints exactly which DSL step caused the failure
- **Flaky test detection** — tests with ≥ 3 failures and ≥ 1 pass in the last 30 days are flagged automatically
- **Named locators** — save reusable CSS/XPath selectors in the Locators library and reference them in DSL steps
- **Dashboard analytics** — quality score, pass-rate trends, suite coverage, and flaky test report

---

## Writing Tests

### 1. Create a Project

Go to **Settings** and create a project with a name and optional `base_url` / `api_base_url`.

### 2. Create a Suite

Go to **Test Suites → New Suite**. Choose a type:
- `web` — Playwright browser tests
- `api` — REST API tests with `requests`
- `mixed` — both web and API steps in one test

### 3. Write Test Cases

Open a test case in the **Test Editor**. Use the **DSL / Raw** toggle to switch modes.

#### Web UI Example

```
Open browser and go to "https://myapp.com/login"
Type "admin" in field "Username"
Type "secret" in field "Password"
Click on button "Sign In"
Assert page contains "Welcome back"
Assert url contains "/dashboard"
Take screenshot
```

#### REST API Example

```
Set header "Authorization" to "Bearer my-token"
Send GET request to "/api/users/me"
Assert status code is 200
Assert response field "role" equals "admin"
Assert response time is less than 500ms
```

#### Using Named Locators

Save a locator named `submit-btn` in the **Locators** page, then reference it:

```
Click on locator "submit-btn"
Assert locator "submit-btn" is visible
```

Click **Parse →** to preview the generated Pytest code. Click **Save**, then **Run This Test** to execute with live output.

---

## DSL Keyword Reference

### Web UI (Playwright)

| DSL Step | Generated Code |
|---|---|
| `Open browser and go to "url"` | `page.goto("url")` |
| `Go to "url"` | `page.goto("url")` |
| `Click on button "text"` | `page.click("text=text")` |
| `Click on "selector"` | `page.click("selector")` |
| `Type "value" in field "placeholder"` | `page.fill("[placeholder='placeholder']", "value")` |
| `Fill "selector" with "value"` | `page.fill("selector", "value")` |
| `Assert page contains "text"` | `assert "text" in page.content()` |
| `Assert page title is "title"` | `assert page.title() == "title"` |
| `Assert element "sel" is visible` | `assert page.is_visible("sel")` |
| `Assert element "sel" contains "text"` | `assert "text" in page.inner_text("sel")` |
| `Assert url contains "path"` | `assert "path" in page.url` |
| `Wait for "selector"` | `page.wait_for_selector("selector")` |
| `Wait N seconds` | `page.wait_for_timeout(N * 1000)` |
| `Take screenshot` | `page.screenshot(path="screenshot.png")` |
| `Select "opt" from dropdown "sel"` | `page.select_option("sel", "opt")` |
| `Press key "key"` | `page.keyboard.press("key")` |
| `Scroll to bottom` | `page.evaluate("window.scrollTo(0, document.body.scrollHeight)")` |
| `Hover over "selector"` | `page.hover("selector")` |

### Named Locators (requires Locators library)

| DSL Step | Behavior |
|---|---|
| `Click on locator "name"` | Resolves saved locator, then clicks |
| `Type "value" in locator "name"` | Resolves saved locator, then fills |
| `Fill locator "name" with "value"` | Resolves saved locator, then fills |
| `Assert locator "name" is visible` | Resolves saved locator, then asserts visible |
| `Assert locator "name" contains "text"` | Resolves saved locator, then asserts text |
| `Hover over locator "name"` | Resolves saved locator, then hovers |
| `Wait for locator "name"` | Resolves saved locator, then waits |

### REST API (requests)

| DSL Step | Generated Code |
|---|---|
| `Send GET request to "path"` | `response = requests.get(BASE_URL + "path", headers=headers)` |
| `Send POST request to "path" with body '{"k":"v"}'` | `response = requests.post(BASE_URL + "path", json=..., headers=headers)` |
| `Send PUT request to "path" with body '{"k":"v"}'` | `response = requests.put(...)` |
| `Send DELETE request to "path"` | `response = requests.delete(...)` |
| `Assert status code is N` | `assert response.status_code == N` |
| `Assert response contains "key"` | `assert "key" in response.json()` |
| `Assert response field "key" equals "value"` | `assert response.json()["key"] == "value"` |
| `Assert response is not empty` | `assert response.json() is not None` |
| `Set header "key" to "value"` | `headers["key"] = "value"` |
| `Assert response time is less than Nms` | `assert response.elapsed.total_seconds() * 1000 < N` |

---

## Running Tests

| Method | How |
|---|---|
| Single test | **Run This Test** button in the Test Editor |
| Full suite | Test Cases list → select tests → **Run Selected** |
| API trigger | `POST /api/executions` `{ "suite_id": 1, "environment": "QA", "test_case_ids": [1, 2] }` |

After triggering, you are redirected to the **Live Execution** page where logs stream in real time. When complete, **Execution Detail** shows per-test results including:
- Pass / fail / skipped status
- Duration
- Which DSL step failed
- Full error traceback
- Failure screenshot (for web tests) — click any failed row to expand

---

## Database Migrations

```bash
# Apply all migrations
docker compose exec backend alembic upgrade head

# Create a new migration after model changes
docker compose exec backend alembic revision --autogenerate -m "description"
```

---

## Running Backend Tests

```bash
# All tests
cd backend && pytest tests/

# Single test
cd backend && pytest tests/test_dsl_parser.py::TestWebKeywords::test_click_button

# Test class
cd backend && pytest tests/test_dsl_parser.py::TestApiKeywords
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://qa_user:qa_password@db:5432/qa_insight` | PostgreSQL connection string |
| `SECRET_KEY` | `change-me-in-production` | App secret key |
| `DISPLAY` | `:99` | X display for headed Playwright (Docker only) |

Set in `backend/.env` for local development, or in the `environment` section of `docker-compose.yml`.

---

## Project Structure

```
qa-insight/
├── backend/
│   ├── main.py                  # FastAPI entry point, router registration
│   ├── database.py              # SQLAlchemy engine + session
│   ├── seed.py                  # Sample data loader
│   ├── start.sh                 # Docker entrypoint (Xvfb + VNC + uvicorn)
│   ├── models/                  # ORM models: Project, TestSuite, TestCase, Execution, TestResult, Locator
│   ├── schemas/                 # Pydantic request/response schemas
│   ├── routers/
│   │   ├── projects.py          # CRUD for projects
│   │   ├── test_suites.py       # CRUD for suites
│   │   ├── test_cases.py        # CRUD + parse endpoint
│   │   ├── executions.py        # Trigger + query executions
│   │   ├── dashboard.py         # Aggregate analytics
│   │   ├── locators.py          # Named locator library + page scanner
│   │   └── ws.py                # WebSocket endpoint /ws/execution/{id}
│   ├── services/
│   │   ├── dsl_parser.py        # English → Pytest code (pure regex, no AI)
│   │   ├── test_runner.py       # Pytest subprocess engine + WebSocket broadcast
│   │   └── locator_scanner.py   # Playwright page scan for locator suggestions
│   └── alembic/                 # DB migrations
├── frontend/
│   └── src/
│       ├── App.jsx              # Router + global project state
│       ├── api.js               # Axios instance (baseURL /api, response unwrapper)
│       ├── pages/
│       │   ├── Dashboard.jsx    # KPIs, pass-rate chart, flaky test list
│       │   ├── TestSuites.jsx   # Suite list + create
│       │   ├── TestCasesList.jsx# Test cases per suite + bulk run
│       │   ├── TestEditor.jsx   # DSL/Raw editor + parse preview + single run
│       │   ├── Executions.jsx   # Execution history list
│       │   ├── ExecutionDetail.jsx # Per-test results, screenshots, logs
│       │   ├── LiveExecution.jsx   # Real-time WebSocket log stream
│       │   ├── Locators.jsx     # Named locator CRUD + page scanner
│       │   └── Settings.jsx     # Project creation
│       ├── components/
│       │   ├── Sidebar.jsx      # Navigation + project switcher
│       │   ├── StatusBadge.jsx  # Pass/fail/skipped pill
│       │   └── KPICard.jsx      # Dashboard metric card
│       └── hooks/
│           └── useWebSocket.js  # WebSocket connection + message dispatch
├── docker-compose.yml
└── README.md
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL 15 |
| Test Engine | Pytest, Playwright (Chromium), requests, pytest-json-report |
| Frontend | React 18, Vite, Tailwind CSS, Recharts, CodeMirror 6 |
| Real-time | WebSockets (FastAPI native) |
| Browser Display | Xvfb, x11vnc, noVNC (port 6080) |
| Container | Docker Compose |
