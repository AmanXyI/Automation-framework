"""
Test execution engine: runs Pytest as a subprocess, streams output via WebSocket,
parses JSON report, saves results to DB, and classifies failures.
"""

import asyncio
import base64
import json
import os
import re
import shutil
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from models.execution import Execution, ExecutionStatus
from models.locator import Locator
from models.project import Project
from models.test_case import TestCase
from models.test_result import TestResult, ResultStatus
from models.test_suite import TestSuite
from services.dsl_parser import parse_dsl_to_pytest

# WebSocket connection manager (populated by ws.py)
_ws_connections: dict[int, list] = {}


def register_ws(execution_id: int, websocket) -> None:
    _ws_connections.setdefault(execution_id, []).append(websocket)


def unregister_ws(execution_id: int, websocket) -> None:
    conns = _ws_connections.get(execution_id, [])
    if websocket in conns:
        conns.remove(websocket)


async def _broadcast(execution_id: int, msg: dict) -> None:
    payload = json.dumps(msg)
    dead = []
    for ws in _ws_connections.get(execution_id, []):
        try:
            await ws.send_text(payload)
        except Exception:
            dead.append(ws)
    for ws in dead:
        unregister_ws(execution_id, ws)


# ---------------------------------------------------------------------------
# Log filtering — strip pytest boilerplate that adds no signal
# ---------------------------------------------------------------------------

_NOISE_RE = re.compile(
    r"^(platform\s|rootdir:|plugins:|collected\s\d|=+ test session starts =+|cacheprovider|no tests ran)"
)


def _should_emit(line: str) -> bool:
    stripped = line.strip()
    if not stripped:
        return False
    if _NOISE_RE.match(stripped):
        return False
    return True


# ---------------------------------------------------------------------------
# Step injection — adds print() calls after each DSL comment so steps stream live
# ---------------------------------------------------------------------------

def _inject_step_prints(code: str) -> str:
    """Insert print('[STEP] N/M: ...') after each DSL comment inside the test function."""
    lines = code.splitlines()

    # First pass: count steps (indented # lines inside def test_)
    in_test = False
    total = 0
    for line in lines:
        if re.match(r"^def test_", line):
            in_test = True
        elif in_test and re.match(r"^    # .+", line):
            total += 1

    # Second pass: inject prints after each comment
    result = []
    in_test = False
    step_num = 0
    for line in lines:
        result.append(line)
        if re.match(r"^def test_", line):
            in_test = True
        elif in_test and re.match(r"^    # .+", line):
            step_num += 1
            step_text = line.strip()[2:]  # strip "# "
            escaped = step_text.replace("\\", "\\\\").replace('"', '\\"')
            result.append(f'    print("[STEP] {step_num}/{total}: {escaped}", flush=True)')

    return "\n".join(result)


# ---------------------------------------------------------------------------
# Failure classification
# ---------------------------------------------------------------------------

def _classify_failure(error_message: Optional[str]) -> str:
    if not error_message:
        return "Unknown error"
    if "TimeoutError" in error_message:
        return "Element not found / timeout"
    if "AssertionError" in error_message and "status_code" in error_message:
        return "Unexpected status code"
    if "AssertionError" in error_message:
        return "Assertion failed"
    if "ConnectionError" in error_message:
        return "Network/connection error"
    return "Unknown error"


# ---------------------------------------------------------------------------
# Failed step extraction — last [STEP] line = the step being executed when crash occurred
# ---------------------------------------------------------------------------

def _extract_failed_step(log_lines: list[str]) -> Optional[str]:
    for line in reversed(log_lines):
        stripped = line.strip()
        if stripped.startswith("[STEP]"):
            return stripped
    return None


# ---------------------------------------------------------------------------
# Flaky detection helper
# ---------------------------------------------------------------------------

def _update_flaky_status(db: Session, test_case_id: int) -> None:
    from sqlalchemy import func
    from models.test_result import TestResult as TR, ResultStatus as RS
    from datetime import timedelta

    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    counts = (
        db.query(TR.status, func.count(TR.id))
        .filter(TR.test_case_id == test_case_id, TR.created_at >= cutoff)
        .group_by(TR.status)
        .all()
    )
    stat_map = {s: c for s, c in counts}
    failed = stat_map.get(RS.failed, 0)
    passed = stat_map.get(RS.passed, 0)

    tc = db.get(TestCase, test_case_id)
    if tc:
        tc.is_flaky = failed >= 3 and passed >= 1
        tc.flaky_count = failed
        db.commit()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _log(execution_id: int, text: str, level: str = "info"):
    """Return a broadcast coroutine for a [runner] log line."""
    return _broadcast(execution_id, {"type": "log", "level": level, "data": text})


# ---------------------------------------------------------------------------
# Main runner
# ---------------------------------------------------------------------------

async def run_execution(execution_id: int, test_case_ids: list[int], db: Session) -> None:
    execution: Execution = db.get(Execution, execution_id)
    if not execution:
        return

    # Load project and locators once (shared across all test cases)
    project: Project = db.get(Project, execution.project_id)
    locator_map: dict = {}
    if project:
        locator_map = {
            r.name: r.selector
            for r in db.query(Locator).filter(Locator.project_id == project.id).all()
        }

    # Cache suite context by suite_id — for normal runs there's one suite;
    # for marker runs test cases may span multiple suites.
    _suite_cache: dict[int, tuple[str, str]] = {}

    def _get_suite_context(suite_id: int) -> tuple[str, str]:
        if suite_id not in _suite_cache:
            s = db.get(TestSuite, suite_id)
            s_type = s.suite_type.value if s else "web"
            s_url = (project.base_url or project.api_base_url or "") if project else ""
            _suite_cache[suite_id] = (s_type, s_url)
        return _suite_cache[suite_id]

    run_dir = f"/tmp/qa_insight_runs/{execution_id}"
    os.makedirs(run_dir, exist_ok=True)

    # conftest.py: screenshot-on-failure hook for all tests
    screenshot_path = os.path.join(run_dir, "screenshot_failure.png")
    conftest_path = os.path.join(run_dir, "conftest.py")
    _stealth_js = (
        "Object.defineProperty(navigator,'webdriver',{get:()=>undefined});"
        "window.chrome={runtime:{}};"
        "Object.defineProperty(navigator,'plugins',{get:()=>[1,2,3,4,5]});"
        "Object.defineProperty(navigator,'languages',{get:()=>['en-US','en']});"
    )
    _ua = (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/125.0.0.0 Safari/537.36"
    )
    with open(conftest_path, "w", encoding="utf-8") as f:
        f.write(
            "import pytest\n\n"
            f"_SCREENSHOT_PATH = {repr(screenshot_path)}\n"
            f"_STEALTH_JS = {repr(_stealth_js)}\n"
            f"_UA = {repr(_ua)}\n\n"
            "@pytest.hookimpl(tryfirst=True, hookwrapper=True)\n"
            "def pytest_runtest_makereport(item, call):\n"
            "    outcome = yield\n"
            "    rep = outcome.get_result()\n"
            "    setattr(item, f'rep_{rep.when}', rep)\n"
            "    if rep.when == 'call' and rep.failed and 'page' in getattr(item, 'funcargs', {}):\n"
            "        try:\n"
            "            item.funcargs['page'].screenshot(path=_SCREENSHOT_PATH)\n"
            "        except Exception:\n"
            "            pass\n\n"
            "@pytest.fixture(scope='session')\n"
            "def browser_type_launch_options(browser_type_launch_options):\n"
            "    return {**browser_type_launch_options, 'headless': False, "
            "'slow_mo': 800, 'args': ['--start-maximized']}\n\n"
            "@pytest.fixture\n"
            "def browser_context_args(browser_context_args):\n"
            "    return {**browser_context_args, 'user_agent': _UA,\n"
            "            'extra_http_headers': {'Accept-Language': 'en-US,en;q=0.9'}}\n\n"
            "@pytest.fixture(autouse=True)\n"
            "def _stealth(request):\n"
            "    if 'page' in request.fixturenames:\n"
            "        p = request.getfixturevalue('page')\n"
            "        p.add_init_script(_STEALTH_JS)\n"
            "    yield\n"
        )

    execution.status = ExecutionStatus.running
    execution.started_at = datetime.now(timezone.utc)
    execution.total_tests = len(test_case_ids)
    db.commit()

    total = len(test_case_ids)
    ts = execution.started_at.strftime("%Y-%m-%d %H:%M UTC")
    SEP = "═" * 52
    DIV = "─" * 52

    await _log(execution_id, f"[runner] {SEP}", "system")
    await _log(execution_id, f"[runner] Execution #{execution_id}  ·  {total} test(s)  ·  {ts}", "system")
    await _log(execution_id, f"[runner] {SEP}", "system")

    passed_count = 0
    failed_count = 0
    skipped_count = 0

    for idx, tc_id in enumerate(test_case_ids, start=1):
        tc: TestCase = db.get(TestCase, tc_id)
        if not tc:
            continue

        if tc.mode == "dsl":
            if not tc.dsl_content:
                await _log(execution_id, f"[runner] SKIP  {tc.name}  —  no DSL content", "warning")
                skipped_count += 1
                _save_result(db, execution_id, tc_id, ResultStatus.skipped, 0.0, None, None, None)
                continue
            try:
                suite_type, base_url = _get_suite_context(tc.suite_id)
                code = parse_dsl_to_pytest(tc.dsl_content, tc.name, suite_type, base_url, locators=locator_map)
            except ValueError as e:
                await _log(execution_id, f"[runner] FAILED  {tc.name}  —  DSL parse error: {e}", "error")
                failed_count += 1
                _save_result(db, execution_id, tc_id, ResultStatus.failed, 0.0, str(e), "DSL parse error", None)
                continue
            code = _inject_step_prints(code)
        else:
            code = tc.raw_code
            if not code:
                await _log(execution_id, f"[runner] SKIP  {tc.name}  —  no code generated", "warning")
                skipped_count += 1
                _save_result(db, execution_id, tc_id, ResultStatus.skipped, 0.0, None, None, None)
                continue

        test_file = os.path.join(run_dir, f"test_{tc_id}.py")
        with open(test_file, "w", encoding="utf-8") as f:
            f.write(code)

        report_file = os.path.join(run_dir, f"report_{tc_id}.json")
        cmd = [
            "python", "-m", "pytest", test_file,
            "--json-report", f"--json-report-file={report_file}",
            "-v", "--tb=short", "--headed",
            "--capture=no",  # let print() calls through so [STEP] lines stream live
        ]

        await _log(execution_id, f"[runner] {DIV}", "system")
        await _log(execution_id, f"[runner] TEST {idx}/{total}  →  {tc.name}", "system")
        await _log(execution_id, f"[runner] {DIV}", "system")

        start = datetime.now(timezone.utc)
        log_lines: list[str] = []

        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
                cwd=run_dir,
            )

            async for raw in proc.stdout:
                line = raw.decode(errors="replace").rstrip()
                log_lines.append(line)
                if _should_emit(line):
                    # Assign level based on content
                    if line.strip().startswith("[STEP]"):
                        level = "step"
                    elif "PASSED" in line:
                        level = "pass"
                    elif "FAILED" in line or "ERROR" in line:
                        level = "error"
                    elif line.strip().startswith("E "):
                        level = "error"
                    else:
                        level = "info"
                    await _broadcast(execution_id, {"type": "log", "level": level, "data": line})

            await proc.wait()
        except Exception as e:
            await _log(execution_id, f"[runner] Process error: {e}", "error")
            failed_count += 1
            _save_result(db, execution_id, tc_id, ResultStatus.failed, 0.0, str(e), None, "\n".join(log_lines))
            continue

        duration = (datetime.now(timezone.utc) - start).total_seconds()

        # Parse JSON report
        status = ResultStatus.failed
        error_msg = None

        if os.path.exists(report_file):
            try:
                with open(report_file, encoding="utf-8") as f:
                    report = json.load(f)
                tests = report.get("tests", [])
                if tests:
                    outcome = tests[0].get("outcome", "failed")
                    if outcome == "passed":
                        status = ResultStatus.passed
                    elif outcome == "skipped":
                        status = ResultStatus.skipped
                    else:
                        status = ResultStatus.failed
                    call_info = tests[0].get("call", {})
                    error_msg = call_info.get("longrepr") if call_info else None
            except Exception as e:
                error_msg = f"Failed to parse report: {e}"
        else:
            error_msg = "No JSON report generated"

        dur_str = f"{duration:.1f}s"
        failed_step = None
        screenshot_b64 = None
        failure_reason = None

        if status == ResultStatus.failed:
            base_reason = _classify_failure(error_msg)
            failed_step = _extract_failed_step(log_lines)
            failure_reason = f"{base_reason} — {failed_step}" if failed_step else base_reason
            # Read screenshot captured by conftest hook on failure
            if os.path.exists(screenshot_path):
                try:
                    with open(screenshot_path, "rb") as img_f:
                        screenshot_b64 = base64.b64encode(img_f.read()).decode("utf-8")
                    os.remove(screenshot_path)
                    await _log(execution_id, "[runner] Screenshot captured ✓", "info")
                except Exception:
                    await _log(execution_id, "[runner] Screenshot read failed", "warning")
            else:
                await _log(execution_id, "[runner] No screenshot found (non-browser test or capture failed)", "warning")

        if status == ResultStatus.passed:
            passed_count += 1
            await _log(execution_id, f"[runner] PASSED ✓  ({dur_str})", "pass")
        elif status == ResultStatus.skipped:
            skipped_count += 1
            await _log(execution_id, f"[runner] SKIPPED  ({dur_str})", "warning")
        else:
            failed_count += 1
            short_err = (error_msg or "unknown")[:140].replace("\n", " ↵ ")
            if failed_step:
                await _log(execution_id, f"[runner] FAILED ✗  ({dur_str})  at {failed_step}", "error")
            else:
                await _log(execution_id, f"[runner] FAILED ✗  ({dur_str})", "error")
            await _log(execution_id, f"[runner] {short_err}", "error")

        _save_result(db, execution_id, tc_id, status, duration, error_msg, failure_reason, "\n".join(log_lines), screenshot_b64, failed_step)
        _update_flaky_status(db, tc_id)

        await _broadcast(execution_id, {
            "type": "result",
            "data": {"test_case_id": tc_id, "name": tc.name, "status": status.value, "duration": duration},
        })

    # Final summary
    total_run = passed_count + failed_count + skipped_count
    pass_rate = (passed_count / total_run * 100) if total_run > 0 else 0.0

    if failed_count == 0 and skipped_count == 0:
        final_status = ExecutionStatus.passed
    elif passed_count == 0:
        final_status = ExecutionStatus.failed
    else:
        final_status = ExecutionStatus.partial

    execution.status = final_status
    execution.completed_at = datetime.now(timezone.utc)
    execution.duration_seconds = (execution.completed_at - execution.started_at).total_seconds()
    execution.passed_count = passed_count
    execution.failed_count = failed_count
    execution.skipped_count = skipped_count
    execution.pass_rate = round(pass_rate, 2)
    db.commit()

    total_dur = execution.duration_seconds
    summary_level = "pass" if failed_count == 0 else "error"

    await _log(execution_id, f"[runner] {SEP}", "system")
    await _log(execution_id, f"[runner] Done  ·  {passed_count} passed  ·  {failed_count} failed  ·  {skipped_count} skipped  ·  {pass_rate:.1f}%", summary_level)
    await _log(execution_id, f"[runner] Total duration: {total_dur:.1f}s", "system")
    await _log(execution_id, f"[runner] {SEP}", "system")

    await _broadcast(execution_id, {
        "type": "done",
        "data": {
            "status": final_status.value,
            "passed": passed_count,
            "failed": failed_count,
            "skipped": skipped_count,
            "pass_rate": pass_rate,
            "duration": execution.duration_seconds,
        },
    })

    try:
        shutil.rmtree(run_dir)
    except Exception:
        pass


def _save_result(
    db: Session,
    execution_id: int,
    test_case_id: int,
    status: ResultStatus,
    duration: float,
    error_message: Optional[str],
    failure_reason: Optional[str],
    log_output: Optional[str],
    screenshot_base64: Optional[str] = None,
    failed_step: Optional[str] = None,
) -> None:
    result = TestResult(
        execution_id=execution_id,
        test_case_id=test_case_id,
        status=status,
        duration_seconds=duration,
        error_message=error_message,
        failure_reason=failure_reason,
        log_output=log_output,
        screenshot_base64=screenshot_base64,
    )
    db.add(result)
    db.commit()
