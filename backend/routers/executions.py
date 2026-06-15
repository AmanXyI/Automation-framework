import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy import any_
from sqlalchemy.orm import Session, joinedload
from database import get_db
from models.execution import Execution, ExecutionStatus
from models.test_case import TestCase
from models.test_suite import TestSuite
from schemas.execution import ExecutionCreate, ExecutionByMarker, ExecutionOut, ExecutionSummaryOut
from services.test_runner import run_execution

router = APIRouter(prefix="/api/executions", tags=["executions"])


def _ok(data):
    return {"success": True, "data": data}


@router.post("", response_model=dict)
def trigger_execution(
    body: ExecutionCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    suite: TestSuite = db.get(TestSuite, body.suite_id)
    if not suite:
        raise HTTPException(status_code=404, detail="Suite not found")

    test_case_ids = body.test_case_ids
    if not test_case_ids:
        test_case_ids = [tc.id for tc in db.query(TestCase).filter(TestCase.suite_id == body.suite_id).all()]

    execution = Execution(
        suite_id=body.suite_id,
        project_id=suite.project_id,
        environment=body.environment,
        triggered_by=body.triggered_by,
        status=ExecutionStatus.queued,
        total_tests=len(test_case_ids),
    )
    db.add(execution)
    db.commit()
    db.refresh(execution)

    background_tasks.add_task(_run_in_background, execution.id, test_case_ids)

    return _ok(ExecutionOut.model_validate(execution).model_dump())


@router.post("/by-marker", response_model=dict)
def trigger_by_marker(
    body: ExecutionByMarker,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    test_cases = (
        db.query(TestCase)
        .join(TestSuite, TestCase.suite_id == TestSuite.id)
        .filter(
            TestSuite.project_id == body.project_id,
            body.marker == any_(TestCase.tags),
        )
        .all()
    )
    if not test_cases:
        raise HTTPException(status_code=404, detail=f"No test cases found with marker '{body.marker}'")

    execution = Execution(
        suite_id=None,
        project_id=body.project_id,
        marker=body.marker,
        environment=body.environment,
        triggered_by=body.triggered_by,
        status=ExecutionStatus.queued,
        total_tests=len(test_cases),
    )
    db.add(execution)
    db.commit()
    db.refresh(execution)

    background_tasks.add_task(_run_in_background, execution.id, [tc.id for tc in test_cases])
    return _ok(ExecutionOut.model_validate(execution).model_dump())


def _run_in_background(execution_id: int, test_case_ids: list[int]) -> None:
    from database import SessionLocal
    db = SessionLocal()
    try:
        asyncio.run(run_execution(execution_id, test_case_ids, db))
    finally:
        db.close()


@router.get("", response_model=dict)
def list_executions(
    project_id: int = Query(None),
    suite_id: int = Query(None),
    status: str = Query(None),
    marker: str = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(Execution)
    if project_id:
        q = q.filter(Execution.project_id == project_id)
    if suite_id:
        q = q.filter(Execution.suite_id == suite_id)
    if status:
        q = q.filter(Execution.status == status)
    if marker:
        q = q.filter(Execution.marker == marker)
    total = q.count()
    items = q.order_by(Execution.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return _ok({
        "items": [ExecutionSummaryOut.model_validate(e).model_dump() for e in items],
        "total": total,
        "page": page,
        "page_size": page_size,
    })


@router.get("/{execution_id}", response_model=dict)
def get_execution(execution_id: int, db: Session = Depends(get_db)):
    execution = (
        db.query(Execution)
        .options(joinedload(Execution.results))
        .filter(Execution.id == execution_id)
        .first()
    )
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")

    tc_ids = [r.test_case_id for r in execution.results]
    tc_name_map = {}
    if tc_ids:
        tcs = db.query(TestCase).filter(TestCase.id.in_(tc_ids)).all()
        tc_name_map = {tc.id: tc.name for tc in tcs}

    data = ExecutionOut.model_validate(execution).model_dump()
    for r_dict in data["results"]:
        r_dict["test_case_name"] = tc_name_map.get(r_dict["test_case_id"])
        fr = r_dict.get("failure_reason") or ""
        if " — [STEP]" in fr:
            parts = fr.split(" — [STEP]", 1)
            r_dict["failed_step"] = "[STEP]" + parts[1]
        else:
            r_dict["failed_step"] = None

    return _ok(data)


@router.get("/{execution_id}/results", response_model=dict)
def get_execution_results(execution_id: int, db: Session = Depends(get_db)):
    execution = (
        db.query(Execution)
        .options(joinedload(Execution.results))
        .filter(Execution.id == execution_id)
        .first()
    )
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    from schemas.execution import TestResultOut
    return _ok([TestResultOut.model_validate(r).model_dump() for r in execution.results])
