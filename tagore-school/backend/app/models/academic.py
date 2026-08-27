import uuid

from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, UniqueConstraint, Integer, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database.session import Base


class AcademicYear(Base):
    __tablename__ = "academic_years"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    label = Column(String(20), unique=True, nullable=False)  # e.g. "2026-2027"
    is_active = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    classes = relationship("SchoolClass", back_populates="academic_year", cascade="all, delete-orphan")


class SchoolClass(Base):
    """A standard (grade), e.g. '6', '10', '12', scoped to one academic year."""
    __tablename__ = "classes"
    __table_args__ = (UniqueConstraint("academic_year_id", "name", name="uq_class_year_name"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    academic_year_id = Column(UUID(as_uuid=True), ForeignKey("academic_years.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(10), nullable=False)  # "6".."12"
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    academic_year = relationship("AcademicYear", back_populates="classes")
    sections = relationship("Section", back_populates="school_class", cascade="all, delete-orphan")
    class_subjects = relationship("ClassSubject", back_populates="school_class", cascade="all, delete-orphan")


class Section(Base):
    __tablename__ = "sections"
    __table_args__ = (UniqueConstraint("class_id", "name", name="uq_section_class_name"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    class_id = Column(UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(5), nullable=False)  # "A", "B", ...
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    school_class = relationship("SchoolClass", back_populates="sections")
    enrollments = relationship("StudentEnrollment", back_populates="section", cascade="all, delete-orphan")
    teacher_assignments = relationship("TeacherAssignment", back_populates="section", cascade="all, delete-orphan")


class Subject(Base):
    """Global subject catalog (e.g. Tamil, English, Maths). Reused across classes."""
    __tablename__ = "subjects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(100), unique=True, nullable=False)
    code = Column(String(20), unique=True, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    class_links = relationship("ClassSubject", back_populates="subject", cascade="all, delete-orphan")


class ClassSubject(Base):
    """Which subjects apply to which class (different classes can have different subjects)."""
    __tablename__ = "class_subjects"
    __table_args__ = (UniqueConstraint("class_id", "subject_id", name="uq_class_subject"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    class_id = Column(UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False)
    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    max_marks_default = Column(Integer, default=100, nullable=False)

    school_class = relationship("SchoolClass", back_populates="class_subjects")
    subject = relationship("Subject", back_populates="class_links")


class StudentEnrollment(Base):
    """
    Places a student in a (academic_year, class, section) with a roll number.
    Roll number is unique within a given class+section+year, NOT globally,
    since it may be reused in a different year.
    Historical enrollments are preserved when a student is promoted -
    a NEW enrollment row is created each year rather than overwriting the old one.
    """
    __tablename__ = "student_enrollments"
    __table_args__ = (
        UniqueConstraint("section_id", "roll_number", name="uq_roll_number_per_section"),
        UniqueConstraint("student_id", "section_id", name="uq_student_single_enrollment_per_section"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    section_id = Column(UUID(as_uuid=True), ForeignKey("sections.id", ondelete="CASCADE"), nullable=False, index=True)
    roll_number = Column(String(20), nullable=False, index=True)
    is_current = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="enrollments")
    section = relationship("Section", back_populates="enrollments")


class TeacherAssignment(Base):
    """A teacher's authorized (section [+ optional subject]) access. Enforced server-side."""
    __tablename__ = "teacher_assignments"
    __table_args__ = (UniqueConstraint("teacher_id", "section_id", "subject_id", name="uq_teacher_section_subject"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    section_id = Column(UUID(as_uuid=True), ForeignKey("sections.id", ondelete="CASCADE"), nullable=False)
    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    teacher = relationship("Teacher", back_populates="assignments")
    section = relationship("Section", back_populates="teacher_assignments")
