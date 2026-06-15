import enum
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class ExecutionStatus(str, enum.Enum):
    queued = "queued"
    running = "running"
    passed = "passed"
    failed = "failed"
    partial = "partial"


class Execution(Base):
    __tablename__ = "executions"

    id = Column(Integer, primary_key=True, index=True)
    suite_id = Column(Integer, ForeignKey("test_suites.id"), nullable=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    marker = Column(String(100), nullable=True)
    status = Column(Enum(ExecutionStatus), nullable=False, default=ExecutionStatus.queued)
    triggered_by = Column(String(255), nullable=True, default="manual")
    environment = Column(String(100), nullable=True, default="QA")
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    duration_seconds = Column(Float, nullable=True)
    total_tests = Column(Integer, default=0)
    passed_count = Column(Integer, default=0)
    failed_count = Column(Integer, default=0)
    skipped_count = Column(Integer, default=0)
    pass_rate = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    suite = relationship("TestSuite", back_populates="executions")
    project = relationship("Project", back_populates="executions")
    results = relationship("TestResult", back_populates="execution", cascade="all, delete-orphan")
