from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from models.execution import ExecutionStatus
from models.test_result import ResultStatus


class ExecutionCreate(BaseModel):
    suite_id: int
    environment: str = "QA"
    triggered_by: str = "manual"
    test_case_ids: Optional[List[int]] = None


class ExecutionByMarker(BaseModel):
    project_id: int
    marker: str
    environment: str = "QA"
    triggered_by: str = "manual"


class TestResultOut(BaseModel):
    id: int
    execution_id: int
    test_case_id: int
    test_case_name: Optional[str] = None
    status: ResultStatus
    duration_seconds: Optional[float]
    error_message: Optional[str]
    screenshot_path: Optional[str]
    screenshot_base64: Optional[str] = None
    log_output: Optional[str]
    failure_reason: Optional[str]
    failed_step: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ExecutionSummaryOut(BaseModel):
    id: int
    suite_id: Optional[int]
    project_id: int
    marker: Optional[str] = None
    status: ExecutionStatus
    triggered_by: Optional[str]
    environment: Optional[str]
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    duration_seconds: Optional[float]
    total_tests: int
    passed_count: int
    failed_count: int
    skipped_count: int
    pass_rate: float
    created_at: datetime

    class Config:
        from_attributes = True


class ExecutionOut(BaseModel):
    id: int
    suite_id: Optional[int]
    project_id: int
    marker: Optional[str] = None
    status: ExecutionStatus
    triggered_by: Optional[str]
    environment: Optional[str]
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    duration_seconds: Optional[float]
    total_tests: int
    passed_count: int
    failed_count: int
    skipped_count: int
    pass_rate: float
    created_at: datetime
    results: List[TestResultOut] = []

    class Config:
        from_attributes = True
