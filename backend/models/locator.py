from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Locator(Base):
    __tablename__ = "locators"
    __table_args__ = (UniqueConstraint("project_id", "name", name="uq_locator_project_name"),)

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    selector = Column(Text, nullable=False)
    element_type = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)
    page_url = Column(String(500), nullable=True)
    page_name = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    project = relationship("Project", back_populates="locators")
