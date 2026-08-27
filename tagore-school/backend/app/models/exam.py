import uuid

from sqlalchemy import Column, String, Date, Numeric, ForeignKey, UniqueConstraint, DateTime, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database.session import Base


class Exam(Base):
    """
    A dynamically named examination, scoped to a section within an academic year
    (different sections/classes may run different exams; names are never hardcoded).
    """
    __tablename__ = "exams"
    __table_args__ = (UniqueConstraint("section_id", "name", name="uq_exam_name_per_section"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    section_id = Column(UUID(as_uuid=True), ForeignKey("sections.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(150), nullable=False)  # e.g. "Unit Test 3", teacher-provided, free text
    exam_date = Column(Date, nullable=True)
    created_by_teacher_id = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    section = relationship("Section")
    marks = relationship("Mark", back_populates="exam", cascade="all, delete-orphan")


class Mark(Base):
    """One subject's marks for one student in one exam."""
    __tablename__ = "marks"
    __table_args__ = (UniqueConstraint("student_id", "exam_id", "subject_id", name="uq_mark_student_exam_subject"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    exam_id = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    marks_obtained = Column(Numeric(6, 2), nullable=False)
    max_marks = Column(Numeric(6, 2), nullable=False, default=100)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    student = relationship("Student", back_populates="marks")
    exam = relationship("Exam", back_populates="marks")
    subject = relationship("Subject")
