import enum
from sqlalchemy import Column, Integer, String, Text, Float, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class ResultStatus(str, enum.Enum):
    passed = "passed"
    failed = "failed"
    skipped = "skipped"


class TestResult(Base):
    __tablename__ = "test_results"

    id = Column(Integer, primary_key=True, index=True)
    execution_id = Column(Integer, ForeignKey("executions.id"), nullable=False)
    test_case_id = Column(Integer, ForeignKey("test_cases.id"), nullable=False)
    status = Column(Enum(ResultStatus), nullable=False)
    duration_seconds = Column(Float, nullable=True)
    error_message = Column(Text, nullable=True)
    screenshot_path = Column(String(500), nullable=True)
    screenshot_base64 = Column(Text, nullable=True)
    log_output = Column(Text, nullable=True)
    failure_reason = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    execution = relationship("Execution", back_populates="results")
    test_case = relationship("TestCase", back_populates="results")
