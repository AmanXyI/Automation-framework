from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Schedule(Base):
    __tablename__ = "schedules"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    suite_id = Column(Integer, ForeignKey("test_suites.id", ondelete="SET NULL"), nullable=True)
    marker = Column(String(100), nullable=True)
    label = Column(String(255), nullable=True)
    cron = Column(String(100), nullable=False)
    enabled = Column(Boolean, nullable=False, default=True)
    environment = Column(String(255), nullable=True)
    triggered_by = Column(String(255), nullable=True, default="scheduler")
    last_run_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="schedules")
