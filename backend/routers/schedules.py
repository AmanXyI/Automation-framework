from fastapi import APIRouter, Depends, HTTPException, Query
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.orm import Session
from database import get_db
from models.schedule import Schedule
from schemas.schedule import ScheduleCreate, ScheduleUpdate, ScheduleOut
from services.scheduler import add_job, remove_job, get_next_run

router = APIRouter(prefix="/api/schedules", tags=["schedules"])


def _ok(data):
    return {"success": True, "data": data}


def _serialize(s: Schedule) -> dict:
    d = ScheduleOut.model_validate(s).model_dump()
    nrt = get_next_run(s.id)
    d["next_run_at"] = nrt.isoformat() if nrt else None
    return d


def _validate_cron(cron: str) -> None:
    try:
        CronTrigger.from_crontab(cron)
    except Exception:
        raise HTTPException(status_code=400, detail=f"Invalid cron expression: '{cron}'")


@router.get("", response_model=dict)
def list_schedules(project_id: int = Query(...), db: Session = Depends(get_db)):
    rows = (
        db.query(Schedule)
        .filter(Schedule.project_id == project_id)
        .order_by(Schedule.created_at.desc())
        .all()
    )
    return _ok([_serialize(s) for s in rows])


@router.post("", response_model=dict)
def create_schedule(body: ScheduleCreate, db: Session = Depends(get_db)):
    _validate_cron(body.cron)
    s = Schedule(**body.model_dump())
    db.add(s)
    db.commit()
    db.refresh(s)
    if s.enabled:
        add_job(s)
    return _ok(_serialize(s))


@router.put("/{schedule_id}", response_model=dict)
def update_schedule(schedule_id: int, body: ScheduleUpdate, db: Session = Depends(get_db)):
    s = db.get(Schedule, schedule_id)
    if not s:
        raise HTTPException(status_code=404, detail="Schedule not found")

    data = body.model_dump(exclude_unset=True)
    if "cron" in data and data["cron"]:
        _validate_cron(data["cron"])

    for field, value in data.items():
        setattr(s, field, value)

    db.commit()
    db.refresh(s)

    remove_job(s.id)
    if s.enabled:
        add_job(s)

    return _ok(_serialize(s))


@router.delete("/{schedule_id}", response_model=dict)
def delete_schedule(schedule_id: int, db: Session = Depends(get_db)):
    s = db.get(Schedule, schedule_id)
    if not s:
        raise HTTPException(status_code=404, detail="Schedule not found")
    remove_job(schedule_id)
    db.delete(s)
    db.commit()
    return _ok({"deleted": True})
