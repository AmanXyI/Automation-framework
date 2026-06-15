from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from models.test_case import TestMode


class TestCaseCreate(BaseModel):
    suite_id: int
    name: str
    description: Optional[str] = None
    dsl_content: Optional[str] = None
    raw_code: Optional[str] = None
    mode: TestMode = TestMode.dsl
    tags: Optional[List[str]] = []


class TestCaseUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    dsl_content: Optional[str] = None
    generated_code: Optional[str] = None
    raw_code: Optional[str] = None
    mode: Optional[TestMode] = None
    tags: Optional[List[str]] = None


class TestCaseOut(BaseModel):
    id: int
    suite_id: int
    name: str
    description: Optional[str]
    dsl_content: Optional[str]
    generated_code: Optional[str]
    raw_code: Optional[str]
    mode: TestMode
    tags: Optional[List[str]]
    is_flaky: bool
    flaky_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ParseDSLRequest(BaseModel):
    dsl_content: str
