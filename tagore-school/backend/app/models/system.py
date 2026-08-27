import uuid
import enum

from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, Enum, Text, Numeric, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship

from app.database.session import Base


class UploadStatusEnum(str, enum.Enum):
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    COMPLETED_WITH_ERRORS = "COMPLETED_WITH_ERRORS"
    FAILED = "FAILED"


class ExcelUpload(Base):
    __tablename__ = "excel_uploads"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    section_id = Column(UUID(as_uuid=True), ForeignKey("sections.id", ondelete="SET NULL"), nullable=True)
    exam_id = Column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True)
    original_filename = Column(String(255), nullable=False)
    status = Column(Enum(UploadStatusEnum), nullable=False, default=UploadStatusEnum.PROCESSING)
    total_rows = Column(Integer, default=0)
    success_count = Column(Integer, default=0)
    failure_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    errors = relationship("UploadError", back_populates="upload", cascade="all, delete-orphan")


class UploadError(Base):
    __tablename__ = "upload_errors"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    upload_id = Column(UUID(as_uuid=True), ForeignKey("excel_uploads.id", ondelete="CASCADE"), nullable=False)
    row_number = Column(Integer, nullable=False)
    message = Column(Text, nullable=False)

    upload = relationship("ExcelUpload", back_populates="errors")


class Prediction(Base):
    """Stores AI/ML predicted score-range history per student (module is optional/replaceable)."""
    __tablename__ = "predictions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    predicted_min = Column(Numeric(6, 2), nullable=True)
    predicted_max = Column(Numeric(6, 2), nullable=True)
    predicted_max_total = Column(Numeric(6, 2), nullable=True)
    confidence = Column(String(20), nullable=True)  # LOW / MEDIUM / HIGH
    trend = Column(String(20), nullable=True)  # IMPROVING / DECLINING / STABLE
    model_version = Column(String(50), nullable=False, default="heuristic-v1")
    details = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    actor_user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(100), nullable=False)
    details = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    jti = Column(String(64), unique=True, nullable=False)
    revoked = Column(Integer, default=0, nullable=False)  # 0/1 (bool via int for simple index)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="refresh_tokens")
