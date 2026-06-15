from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ScheduleCreate(BaseModel):
    project_id: int
    suite_id: Optional[int] = None
    marker: Optional[str] = None
    label: Optional[str] = None
    cron: str
    enabled: bool = True
    environment: Optional[str] = None
    triggered_by: Optional[str] = "scheduler"


class ScheduleUpdate(BaseModel):
    suite_id: Optional[int] = None
    marker: Optional[str] = None
    label: Optional[str] = None
    cron: Optional[str] = None
    enabled: Optional[bool] = None
    environment: Optional[str] = None


class ScheduleOut(BaseModel):
    id: int
    project_id: int
    suite_id: Optional[int] = None
    marker: Optional[str] = None
    label: Optional[str] = None
    cron: str
    enabled: bool
    environment: Optional[str] = None
    triggered_by: Optional[str] = None
    last_run_at: Optional[datetime] = None
    next_run_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
