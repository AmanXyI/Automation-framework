from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from database import get_db
from models.locator import Locator
from schemas.locator import LocatorCreate, LocatorUpdate, LocatorOut, ScanRequest
from services.locator_scanner import scan_page

router = APIRouter(prefix="/api/locators", tags=["locators"])


def _ok(data):
    return {"success": True, "data": data}


def _err(msg: str):
    return {"success": False, "error": msg}


@router.get("", response_model=dict)
def list_locators(project_id: int = Query(...), db: Session = Depends(get_db)):
    rows = (
        db.query(Locator)
        .filter(Locator.project_id == project_id)
        .order_by(Locator.name)
        .all()
    )
    return _ok([LocatorOut.model_validate(r).model_dump() for r in rows])


@router.post("", response_model=dict)
def create_locator(body: LocatorCreate, db: Session = Depends(get_db)):
    loc = Locator(**body.model_dump())
    db.add(loc)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=f"A locator named '{body.name}' already exists in this project. Locator names must be unique project-wide.")
    db.refresh(loc)
    return _ok(LocatorOut.model_validate(loc).model_dump())


@router.put("/{loc_id}", response_model=dict)
def update_locator(loc_id: int, body: LocatorUpdate, db: Session = Depends(get_db)):
    loc = db.get(Locator, loc_id)
    if not loc:
        raise HTTPException(status_code=404, detail="Locator not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(loc, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=f"A locator named '{body.name}' already exists in this project. Locator names must be unique project-wide.")
    db.refresh(loc)
    return _ok(LocatorOut.model_validate(loc).model_dump())


@router.delete("/{loc_id}", response_model=dict)
def delete_locator(loc_id: int, db: Session = Depends(get_db)):
    loc = db.get(Locator, loc_id)
    if not loc:
        raise HTTPException(status_code=404, detail="Locator not found")
    db.delete(loc)
    db.commit()
    return _ok({"deleted": True})


@router.post("/scan", response_model=dict)
def scan_locators(body: ScanRequest):
    try:
        suggestions = scan_page(body.url)
        return _ok(suggestions)
    except Exception as e:
        return _err(f"Scan failed: {str(e)}")
