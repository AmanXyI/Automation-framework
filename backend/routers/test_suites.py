from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models.test_suite import TestSuite
from models.test_case import TestCase
from models.locator import Locator
from schemas.test_suite import TestSuiteCreate, TestSuiteUpdate, TestSuiteOut
from services.dsl_parser import parse_dsl_to_pytest

router = APIRouter(prefix="/api/suites", tags=["suites"])


def _ok(data):
    return {"success": True, "data": data}


@router.get("", response_model=dict)
def list_suites(project_id: int = Query(...), db: Session = Depends(get_db)):
    suites = (
        db.query(TestSuite)
        .filter(TestSuite.project_id == project_id)
        .order_by(TestSuite.created_at.desc())
        .all()
    )
    return _ok([TestSuiteOut.model_validate(s).model_dump() for s in suites])


@router.post("", response_model=dict)
def create_suite(body: TestSuiteCreate, db: Session = Depends(get_db)):
    suite = TestSuite(**body.model_dump())
    db.add(suite)
    db.commit()
    db.refresh(suite)
    return _ok(TestSuiteOut.model_validate(suite).model_dump())


@router.put("/{suite_id}", response_model=dict)
def update_suite(suite_id: int, body: TestSuiteUpdate, db: Session = Depends(get_db)):
    suite = db.get(TestSuite, suite_id)
    if not suite:
        raise HTTPException(status_code=404, detail="Suite not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(suite, field, value)
    db.commit()
    db.refresh(suite)
    return _ok(TestSuiteOut.model_validate(suite).model_dump())


@router.delete("/{suite_id}", response_model=dict)
def delete_suite(suite_id: int, db: Session = Depends(get_db)):
    suite = db.get(TestSuite, suite_id)
    if not suite:
        raise HTTPException(status_code=404, detail="Suite not found")
    db.delete(suite)
    db.commit()
    return _ok({"deleted": True})


@router.post("/{suite_id}/regenerate-dsl", response_model=dict)
def regenerate_dsl(suite_id: int, db: Session = Depends(get_db)):
    """Re-parse all DSL test cases in a suite with the latest locators and parser rules."""
    suite = db.get(TestSuite, suite_id)
    if not suite:
        raise HTTPException(status_code=404, detail="Suite not found")

    cases = (
        db.query(TestCase)
        .filter(TestCase.suite_id == suite_id, TestCase.mode == "dsl")
        .all()
    )

    locs = db.query(Locator).filter(Locator.project_id == suite.project_id).all()
    locator_map = {r.name: r.selector for r in locs}
    base_url = suite.project.base_url or suite.project.api_base_url or ""

    updated = []
    errors = []

    for tc in cases:
        if not tc.dsl_content:
            continue
        try:
            code = parse_dsl_to_pytest(
                tc.dsl_content, tc.name, suite.suite_type.value, base_url, locators=locator_map
            )
            tc.generated_code = code
            updated.append(tc.id)
        except ValueError as e:
            errors.append({"id": tc.id, "name": tc.name, "error": str(e)})

    db.commit()
    return _ok({"updated": len(updated), "errors": errors})
