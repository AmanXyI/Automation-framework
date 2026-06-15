from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from models.test_suite import SuiteType


class TestSuiteCreate(BaseModel):
    project_id: int
    name: str
    description: Optional[str] = None
    suite_type: SuiteType = SuiteType.web


class TestSuiteUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    suite_type: Optional[SuiteType] = None


class TestSuiteOut(BaseModel):
    id: int
    project_id: int
    name: str
    description: Optional[str]
    suite_type: SuiteType
    created_at: datetime

    class Config:
        from_attributes = True
