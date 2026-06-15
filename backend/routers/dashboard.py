from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session
from database import get_db
from models.execution import Execution, ExecutionStatus
from models.test_case import TestCase
from models.test_result import TestResult, ResultStatus

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _ok(data):
    return {"success": True, "data": data}


@router.get("", response_model=dict)
def get_dashboard(project_id: int = Query(...), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    seven_days_ago = now - timedelta(days=7)
    fourteen_days_ago = now - timedelta(days=14)

    # --- Latest completed execution ---
    latest_exec = (
        db.query(Execution)
        .filter(
            Execution.project_id == project_id,
            Execution.status != ExecutionStatus.running,
        )
        .order_by(Execution.created_at.desc())
        .first()
    )

    latest_run = None
    if latest_exec:
        latest_run = {
            "id": latest_exec.id,
            "suite_id": latest_exec.suite_id,
            "status": latest_exec.status.value,
            "passed": latest_exec.passed_count or 0,
            "failed": latest_exec.failed_count or 0,
            "skipped": latest_exec.skipped_count or 0,
            "total": latest_exec.total_tests or 0,
            "pass_rate": round(float(latest_exec.pass_rate or 0), 2),
            "duration": round(float(latest_exec.duration_seconds or 0), 1),
            "created_at": latest_exec.created_at.isoformat() if latest_exec.created_at else None,
            "triggered_by": latest_exec.triggered_by,
        }

    # --- KPIs (last 7 days) ---
    base_q = db.query(Execution).filter(
        Execution.project_id == project_id,
        Execution.created_at >= seven_days_ago,
        Execution.status != ExecutionStatus.running,
    )
    total_executions = base_q.count()
    pass_rate_7d = base_q.with_entities(func.avg(Execution.pass_rate)).scalar() or 0.0
    failed_tests_7d = (
        db.query(func.sum(Execution.failed_count))
        .filter(
            Execution.project_id == project_id,
            Execution.created_at >= seven_days_ago,
            Execution.status != ExecutionStatus.running,
        )
        .scalar() or 0
    )
    flaky_tests = (
        db.query(func.count(TestCase.id))
        .join(TestCase.suite)
        .filter(TestCase.is_flaky == True)
        .scalar() or 0
    )
    avg_duration_7d = (
        db.query(func.avg(Execution.duration_seconds))
        .filter(
            Execution.project_id == project_id,
            Execution.created_at >= seven_days_ago,
            Execution.status != ExecutionStatus.running,
        )
        .scalar() or 0.0
    )

    total_tc = db.query(func.count(TestCase.id)).scalar() or 1
    covered_tc = (
        db.query(func.count(func.distinct(TestResult.test_case_id)))
        .join(Execution, TestResult.execution_id == Execution.id)
        .filter(Execution.project_id == project_id)
        .scalar() or 0
    )
    coverage_pct = min(100.0, covered_tc / total_tc * 100)
    quality_score = min(100, round((pass_rate_7d * 0.7) + (coverage_pct * 0.3)))

    # --- Execution trend: last 10 individual runs (newest last so chart reads left→right) ---
    last_10 = (
        db.query(Execution)
        .filter(
            Execution.project_id == project_id,
            Execution.status != ExecutionStatus.running,
        )
        .order_by(Execution.created_at.desc())
        .limit(10)
        .all()
    )
    execution_trend = [
        {
            "label": e.created_at.strftime("%m/%d %H:%M") if e.created_at else f"#{e.id}",
            "run_id": e.id,
            "passed": e.passed_count or 0,
            "failed": e.failed_count or 0,
            "skipped": e.skipped_count or 0,
            "pass_rate": round(float(e.pass_rate or 0), 2),
        }
        for e in reversed(last_10)
    ]

    # --- Result distribution: latest execution only ---
    if latest_exec:
        dist_rows = (
            db.query(TestResult.status, func.count(TestResult.id))
            .filter(TestResult.execution_id == latest_exec.id)
            .group_by(TestResult.status)
            .all()
        )
        test_result_distribution = {s.value: c for s, c in dist_rows}
    else:
        test_result_distribution = {}

    # --- Failure trend (last 14 days, daily — kept for the line chart) ---
    fail_trend_rows = (
        db.query(
            func.date_trunc("day", Execution.created_at).label("day"),
            func.sum(Execution.failed_count).label("failed"),
        )
        .filter(
            Execution.project_id == project_id,
            Execution.created_at >= fourteen_days_ago,
            Execution.status != ExecutionStatus.running,
        )
        .group_by("day")
        .order_by("day")
        .all()
    )
    failure_trend = [
        {"date": row.day.strftime("%Y-%m-%d"), "failed": int(row.failed or 0)}
        for row in fail_trend_rows
    ]

    # --- Top failing tests ---
    top_failing = (
        db.query(
            TestCase.id,
            TestCase.name,
            func.count(TestResult.id).label("failure_count"),
            func.max(TestResult.created_at).label("last_failed"),
        )
        .join(TestResult, TestResult.test_case_id == TestCase.id)
        .join(Execution, TestResult.execution_id == Execution.id)
        .filter(
            Execution.project_id == project_id,
            TestResult.status == ResultStatus.failed,
        )
        .group_by(TestCase.id, TestCase.name)
        .order_by(func.count(TestResult.id).desc())
        .limit(5)
        .all()
    )
    top_failing_tests = [
        {
            "id": row.id,
            "name": row.name,
            "failure_count": row.failure_count,
            "last_failed": row.last_failed.isoformat() if row.last_failed else None,
        }
        for row in top_failing
    ]

    # --- Recent executions ---
    recent = (
        db.query(Execution)
        .filter(Execution.project_id == project_id)
        .order_by(Execution.created_at.desc())
        .limit(5)
        .all()
    )
    recent_executions = [
        {
            "id": e.id,
            "suite_id": e.suite_id,
            "status": e.status.value,
            "triggered_by": e.triggered_by,
            "environment": e.environment,
            "pass_rate": e.pass_rate,
            "created_at": e.created_at.isoformat() if e.created_at else None,
            "duration_seconds": e.duration_seconds,
        }
        for e in recent
    ]

    # --- Flaky test analysis ---
    flaky_rows = (
        db.query(
            TestCase.id,
            TestCase.flaky_count,
            func.count(TestResult.id).label("total_runs"),
        )
        .join(TestResult, TestResult.test_case_id == TestCase.id)
        .join(Execution, TestResult.execution_id == Execution.id)
        .filter(Execution.project_id == project_id, TestCase.is_flaky == True)
        .group_by(TestCase.id, TestCase.flaky_count)
        .all()
    )
    flaky_analysis = {"high": 0, "medium": 0, "low": 0}
    for row in flaky_rows:
        if row.total_runs == 0:
            continue
        rate = row.flaky_count / row.total_runs * 100
        if rate > 30:
            flaky_analysis["high"] += 1
        elif rate >= 10:
            flaky_analysis["medium"] += 1
        else:
            flaky_analysis["low"] += 1

    return _ok({
        "latest_run": latest_run,
        "total_executions": total_executions,
        "pass_rate": round(float(pass_rate_7d), 2),
        "failed_tests": int(failed_tests_7d),
        "flaky_tests": int(flaky_tests),
        "avg_duration": round(float(avg_duration_7d), 2),
        "quality_score": quality_score,
        "execution_trend": execution_trend,
        "test_result_distribution": test_result_distribution,
        "failure_trend": failure_trend,
        "top_failing_tests": top_failing_tests,
        "recent_executions": recent_executions,
        "flaky_test_analysis": flaky_analysis,
    })
