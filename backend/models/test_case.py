import enum
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum, Boolean, ARRAY
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class TestMode(str, enum.Enum):
    dsl = "dsl"
    raw = "raw"


class TestCase(Base):
    __tablename__ = "test_cases"

    id = Column(Integer, primary_key=True, index=True)
    suite_id = Column(Integer, ForeignKey("test_suites.id"), nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    dsl_content = Column(Text, nullable=True)
    generated_code = Column(Text, nullable=True)
    raw_code = Column(Text, nullable=True)
    mode = Column(Enum(TestMode), nullable=False, default=TestMode.dsl)
    tags = Column(ARRAY(String), nullable=True, default=[])
    is_flaky = Column(Boolean, default=False)
    flaky_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    suite = relationship("TestSuite", back_populates="test_cases")
    results = relationship("TestResult", back_populates="test_case", cascade="all, delete-orphan")
