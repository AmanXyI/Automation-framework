from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class LocatorCreate(BaseModel):
    project_id: int
    name: str
    selector: str
    element_type: Optional[str] = None
    description: Optional[str] = None
    page_url: Optional[str] = None
    page_name: Optional[str] = None


class LocatorUpdate(BaseModel):
    name: Optional[str] = None
    selector: Optional[str] = None
    element_type: Optional[str] = None
    description: Optional[str] = None
    page_url: Optional[str] = None
    page_name: Optional[str] = None


class LocatorOut(BaseModel):
    id: int
    project_id: int
    name: str
    selector: str
    element_type: Optional[str]
    description: Optional[str]
    page_url: Optional[str]
    page_name: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ScanRequest(BaseModel):
    url: str
    project_id: int
