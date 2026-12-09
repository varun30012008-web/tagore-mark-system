from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.responses import Response
from sqlalchemy.orm import Session
import io
import pandas as pd

from app.database.session import get_db
from app.api.v1.deps import require_teacher
from app.models.user import User
from app.models.academic import TeacherAssignment, Section, SchoolClass, AcademicYear, StudentEnrollment
from app.models.exam import Exam
from app.models.system import ExcelUpload, UploadError, UploadStatusEnum, AuditLog
from app.services.excel_service import validate_file_metadata, process_workbook
from app.services.analytics_service import class_analytics
from app.schemas.teacher import (
    AssignedSectionOut, ExcelUploadResultOut, UploadErrorOut, UploadHistoryItemOut, ClassAnalyticsOut,
    PaginatedResponse,
)
import math

router = APIRouter(prefix="/teacher", tags=["Teacher Portal"])


def _assert_section_access(db: Session, teacher_id, section_id):
    """Enforced server-side: a teacher may only act on sections they are assigned to."""
    assignment = db.query(TeacherAssignment).filter(
        TeacherAssignment.teacher_id == teacher_id, TeacherAssignment.section_id == section_id
    ).first()
    if not assignment:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                             detail="You are not authorized to access this class/section.")


@router.get("/classes", response_model=list[AssignedSectionOut])
def get_my_classes(user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    teacher = user.teacher
    assignments = db.query(TeacherAssignment).filter(TeacherAssignment.teacher_id == teacher.id).all()

    seen_sections = {}
    for a in assignments:
        seen_sections[str(a.section_id)] = a.section_id

    results = []
    for section_id in seen_sections.values():
        section = db.query(Section).filter(Section.id == section_id).first()
        school_class = db.query(SchoolClass).filter(SchoolClass.id == section.class_id).first()
        academic_year = db.query(AcademicYear).filter(AcademicYear.id == school_class.academic_year_id).first()
        student_count = db.query(StudentEnrollment).filter(
            StudentEnrollment.section_id == section.id, StudentEnrollment.is_current == True  # noqa: E712
        ).count()
        results.append(AssignedSectionOut(
            section_id=str(section.id), class_name=school_class.name, section_name=section.name,
            academic_year=academic_year.label, student_count=student_count,
        ))
    return results


@router.get("/dashboard")
def teacher_dashboard(user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    teacher = user.teacher
    section_ids = [a.section_id for a in db.query(TeacherAssignment).filter(TeacherAssignment.teacher_id == teacher.id)]
    exam_count = db.query(Exam).filter(Exam.section_id.in_(section_ids)).count() if section_ids else 0
    recent_uploads = (
        db.query(ExcelUpload)
        .filter(ExcelUpload.teacher_id == teacher.id)
        .order_by(ExcelUpload.created_at.desc())
        .limit(5)
        .all()
    )
    return {
        "teacher_name": teacher.full_name,
        "assigned_section_count": len(set(str(s) for s in section_ids)),
        "total_exams_created": exam_count,
        "recent_uploads": [
            {"filename": u.original_filename, "status": u.status.value, "created_at": u.created_at.isoformat()}
            for u in recent_uploads
        ],
    }


@router.get("/template")
def download_excel_template(
    user: User = Depends(require_teacher),
):
    """Provides a ready-to-use sample Excel template with required columns."""
    sample_data = {
        "Roll Number": [10245, 10246, 10247],
        "Student Name": ["Arun Kumar", "Divya Sri", "Karthik Raja"],
        "Date of Birth": ["15-08-2010", "22-11-2010", "03-04-2010"],
        "Tamil": [95, 78, 65],
        "English": [88, 85, 70],
        "Maths": [95, 78, 65],
        "Science": [89, 88, 70],
        "Social Science": [90, 91, 74],
    }
    df = pd.DataFrame(sample_data)
    out = io.BytesIO()
    with pd.ExcelWriter(out, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Marks")
    out.seek(0)
    
    headers = {
        "Content-Disposition": 'attachment; filename="sample_marks_upload_template.xlsx"',
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }
    return Response(content=out.getvalue(), headers=headers, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


@router.post("/excel-upload", response_model=ExcelUploadResultOut)
async def upload_excel(
    section_id: str = Form(...),
    exam_name: str = Form(..., description="Dynamic, teacher-provided exam name, e.g. 'Unit Test 3'"),
    exam_date: str | None = Form(None, description="YYYY-MM-DD, optional"),
    file: UploadFile = File(...),
    user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    teacher = user.teacher
    _assert_section_access(db, teacher.id, section_id)

    section = db.query(Section).filter(Section.id == section_id).first()
    if not section:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Section not found.")

    file_bytes = await file.read()
    error = validate_file_metadata(file.filename, len(file_bytes))
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)

    # Strip whitespace and unnecessary literal wrapping quotes e.g. "Quarterly Examination" -> Quarterly Examination
    exam_name = exam_name.strip().strip("\"'").strip()
    if not exam_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Examination name is required.")

    parsed_date = None
    if exam_date:
        from datetime import date as date_cls
        try:
            parsed_date = date_cls.fromisoformat(exam_date)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="exam_date must be in YYYY-MM-DD format.")

    exam = db.query(Exam).filter(Exam.section_id == section.id, Exam.name == exam_name).first()
    if not exam:
        exam = Exam(section_id=section.id, name=exam_name, exam_date=parsed_date, created_by_teacher_id=teacher.id)
        db.add(exam)
        db.flush()
    elif parsed_date:
        exam.exam_date = parsed_date

    result = process_workbook(db, file_bytes, section.id, exam.id, section.class_id)

    upload_record = ExcelUpload(
        teacher_id=teacher.id, section_id=section.id, exam_id=exam.id,
        original_filename=file.filename, status=UploadStatusEnum(result.status),
        total_rows=result.total_rows, success_count=result.success_count, failure_count=result.failure_count,
    )
    db.add(upload_record)
    db.flush()
    for e in result.errors:
        db.add(UploadError(upload_id=upload_record.id, row_number=e.row_number, message=e.message))
    db.add(AuditLog(actor_user_id=user.id, action="EXCEL_UPLOAD", details={
        "filename": file.filename, "exam": exam_name, "section_id": str(section.id),
        "success": result.success_count, "failed": result.failure_count,
    }))
    db.commit()

    return ExcelUploadResultOut(
        upload_id=str(upload_record.id), status=result.status, total_rows=result.total_rows,
        success_count=result.success_count, failure_count=result.failure_count,
        errors=[UploadErrorOut(row_number=e.row_number, message=e.message) for e in result.errors],
    )


@router.get("/uploads", response_model=PaginatedResponse[UploadHistoryItemOut])
def upload_history(
    page: int = 1, page_size: int = 20,
    user: User = Depends(require_teacher), db: Session = Depends(get_db),
):
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)

    teacher = user.teacher
    base_query = db.query(ExcelUpload).filter(ExcelUpload.teacher_id == teacher.id)
    total = base_query.count()
    uploads = base_query.order_by(ExcelUpload.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    results = []
    for u in uploads:
        section_label, exam_name = None, None
        if u.section_id:
            section = db.query(Section).filter(Section.id == u.section_id).first()
            if section:
                school_class = db.query(SchoolClass).filter(SchoolClass.id == section.class_id).first()
                section_label = f"{school_class.name}{section.name}" if school_class else section.name
        if u.exam_id:
            exam = db.query(Exam).filter(Exam.id == u.exam_id).first()
            exam_name = exam.name if exam else None

        results.append(UploadHistoryItemOut(
            upload_id=str(u.id), original_filename=u.original_filename, status=u.status.value,
            section_label=section_label, exam_name=exam_name, total_rows=u.total_rows,
            success_count=u.success_count, failure_count=u.failure_count, created_at=u.created_at.isoformat(),
        ))
    return PaginatedResponse(
        items=results, total=total, page=page, page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.get("/exams")
def list_exams_for_section(section_id: str, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    teacher = user.teacher
    _assert_section_access(db, teacher.id, section_id)
    exams = db.query(Exam).filter(Exam.section_id == section_id).order_by(
        Exam.exam_date.desc().nullslast(), Exam.created_at.desc()
    ).all()
    return [{"exam_id": str(e.id), "exam_name": e.name, "exam_date": e.exam_date} for e in exams]


@router.get("/class-analytics", response_model=ClassAnalyticsOut)
def get_class_analytics(section_id: str, exam_id: str, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    teacher = user.teacher
    _assert_section_access(db, teacher.id, section_id)

    assignments = db.query(TeacherAssignment).filter(
        TeacherAssignment.teacher_id == teacher.id,
        TeacherAssignment.section_id == section_id,
    ).all()
    has_section_wide_access = any(assignment.subject_id is None for assignment in assignments)
    assigned_subject_ids = {
        assignment.subject_id for assignment in assignments if assignment.subject_id is not None
    }
    subject_ids = None if has_section_wide_access or not assigned_subject_ids else assigned_subject_ids

    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.section_id == section_id).first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found for this section.")

    data = class_analytics(db, section_id, exam_id, subject_ids=subject_ids)
    return ClassAnalyticsOut(**data)
