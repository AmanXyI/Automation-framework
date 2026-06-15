from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models.test_case import TestCase
from models.test_suite import TestSuite
from models.locator import Locator
from schemas.test_case import TestCaseCreate, TestCaseUpdate, TestCaseOut, ParseDSLRequest
from services.dsl_parser import parse_dsl_to_pytest

router = APIRouter(prefix="/api/test-cases", tags=["test-cases"])


def _ok(data):
    return {"success": True, "data": data}


def _err(msg: str):
    return {"success": False, "error": msg}


@router.get("", response_model=dict)
def list_test_cases(suite_id: int = Query(...), db: Session = Depends(get_db)):
    cases = (
        db.query(TestCase)
        .filter(TestCase.suite_id == suite_id)
        .order_by(TestCase.created_at.desc())
        .all()
    )
    return _ok([TestCaseOut.model_validate(c).model_dump() for c in cases])


@router.post("", response_model=dict)
def create_test_case(body: TestCaseCreate, db: Session = Depends(get_db)):
    tc = TestCase(**body.model_dump())
    db.add(tc)
    db.commit()
    db.refresh(tc)
    return _ok(TestCaseOut.model_validate(tc).model_dump())


@router.put("/{tc_id}", response_model=dict)
def update_test_case(tc_id: int, body: TestCaseUpdate, db: Session = Depends(get_db)):
    tc = db.get(TestCase, tc_id)
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(tc, field, value)
    db.commit()
    db.refresh(tc)
    return _ok(TestCaseOut.model_validate(tc).model_dump())


@router.delete("/{tc_id}", response_model=dict)
def delete_test_case(tc_id: int, db: Session = Depends(get_db)):
    tc = db.get(TestCase, tc_id)
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    db.delete(tc)
    db.commit()
    return _ok({"deleted": True})


def _project_locators(suite: TestSuite, db: Session) -> dict:
    rows = db.query(Locator).filter(Locator.project_id == suite.project_id).all()
    return {r.name: r.selector for r in rows}


@router.post("/{tc_id}/parse-dsl", response_model=dict)
def parse_dsl_preview(tc_id: int, body: ParseDSLRequest, db: Session = Depends(get_db)):
    tc = db.get(TestCase, tc_id)
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    suite: TestSuite = db.get(TestSuite, tc.suite_id)
    try:
        code = parse_dsl_to_pytest(
            body.dsl_content,
            tc.name,
            suite.suite_type.value,
            suite.project.base_url or suite.project.api_base_url or "",
            locators=_project_locators(suite, db),
        )
        return _ok({"generated_code": code})
    except ValueError as e:
        return _err(str(e))


@router.post("/{tc_id}/save-dsl", response_model=dict)
def save_dsl(tc_id: int, body: ParseDSLRequest, db: Session = Depends(get_db)):
    tc = db.get(TestCase, tc_id)
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    suite: TestSuite = db.get(TestSuite, tc.suite_id)
    try:
        code = parse_dsl_to_pytest(
            body.dsl_content,
            tc.name,
            suite.suite_type.value,
            suite.project.base_url or suite.project.api_base_url or "",
            locators=_project_locators(suite, db),
        )
        tc.dsl_content = body.dsl_content
        tc.generated_code = code
        db.commit()
        db.refresh(tc)
        return _ok(TestCaseOut.model_validate(tc).model_dump())
    except ValueError as e:
        return _err(str(e))
