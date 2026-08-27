import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.api.v1.deps import require_admin
from app.models.user import User, Teacher, Student, RoleEnum
from app.models.academic import (
    AcademicYear, SchoolClass, Section, Subject, ClassSubject, StudentEnrollment, TeacherAssignment,
)
from app.models.exam import Exam
from app.models.system import ExcelUpload, AuditLog
from app.core.security import hash_password
from app.schemas.admin import (
    AcademicYearCreate, AcademicYearOut, ClassCreate, ClassOut, SectionCreate, SectionOut,
    SubjectCreate, SubjectOut, ClassSubjectLink, TeacherCreate, TeacherOut,
    TeacherAssignmentCreate, StudentCreate, StudentOut, AdminDashboardOut, PaginatedResponse,
)
import math

router = APIRouter(prefix="/admin", tags=["Admin Portal"])


# ---------------------------------------------------------------- dashboard
@router.get("/dashboard", response_model=AdminDashboardOut)
def dashboard(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    recent = db.query(ExcelUpload).order_by(ExcelUpload.created_at.desc()).limit(5).all()
    return AdminDashboardOut(
        total_students=db.query(Student).count(),
        total_teachers=db.query(Teacher).count(),
        total_classes=db.query(SchoolClass).count(),
        total_sections=db.query(Section).count(),
        total_exams=db.query(Exam).count(),
        recent_uploads=[
            {"filename": u.original_filename, "status": u.status.value, "created_at": u.created_at.isoformat()}
            for u in recent
        ],
    )


# ---------------------------------------------------------------- academic years
@router.post("/academic-years", response_model=AcademicYearOut)
def create_academic_year(payload: AcademicYearCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(AcademicYear).filter(AcademicYear.label == payload.label).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Academic year already exists.")
    if payload.is_active:
        db.query(AcademicYear).update({AcademicYear.is_active: False})
    year = AcademicYear(label=payload.label, is_active=payload.is_active)
    db.add(year)
    db.commit()
    db.refresh(year)
    return AcademicYearOut(id=str(year.id), label=year.label, is_active=year.is_active)


@router.get("/academic-years", response_model=list[AcademicYearOut])
def list_academic_years(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    years = db.query(AcademicYear).order_by(AcademicYear.label.desc()).all()
    return [AcademicYearOut(id=str(y.id), label=y.label, is_active=y.is_active) for y in years]


# ---------------------------------------------------------------- classes
@router.post("/classes", response_model=ClassOut)
def create_class(payload: ClassCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(SchoolClass).filter(
        SchoolClass.academic_year_id == payload.academic_year_id, SchoolClass.name == payload.name
    ).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This class already exists for that academic year.")
    school_class = SchoolClass(academic_year_id=payload.academic_year_id, name=payload.name)
    db.add(school_class)
    db.commit()
    db.refresh(school_class)
    return ClassOut(id=str(school_class.id), name=school_class.name, academic_year_id=str(school_class.academic_year_id))


@router.get("/classes", response_model=list[ClassOut])
def list_classes(academic_year_id: str | None = None, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    query = db.query(SchoolClass)
    if academic_year_id:
        query = query.filter(SchoolClass.academic_year_id == academic_year_id)
    return [ClassOut(id=str(c.id), name=c.name, academic_year_id=str(c.academic_year_id)) for c in query.all()]


# ---------------------------------------------------------------- sections
@router.post("/sections", response_model=SectionOut)
def create_section(payload: SectionCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(Section).filter(Section.class_id == payload.class_id, Section.name == payload.name).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This section already exists for that class.")
    section = Section(class_id=payload.class_id, name=payload.name)
    db.add(section)
    db.commit()
    db.refresh(section)
    return SectionOut(id=str(section.id), name=section.name, class_id=str(section.class_id))


@router.get("/sections", response_model=list[SectionOut])
def list_sections(class_id: str | None = None, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    query = db.query(Section)
    if class_id:
        query = query.filter(Section.class_id == class_id)
    return [SectionOut(id=str(s.id), name=s.name, class_id=str(s.class_id)) for s in query.all()]


# ---------------------------------------------------------------- subjects
@router.post("/subjects", response_model=SubjectOut)
def create_subject(payload: SubjectCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(Subject).filter(Subject.name == payload.name).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Subject already exists.")
    subject = Subject(name=payload.name, code=payload.code)
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return SubjectOut(id=str(subject.id), name=subject.name, code=subject.code)


@router.get("/subjects", response_model=list[SubjectOut])
def list_subjects(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    return [SubjectOut(id=str(s.id), name=s.name, code=s.code) for s in db.query(Subject).all()]


@router.post("/class-subjects")
def link_subject_to_class(payload: ClassSubjectLink, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(ClassSubject).filter(
        ClassSubject.class_id == payload.class_id, ClassSubject.subject_id == payload.subject_id
    ).first()
    if existing:
        existing.max_marks_default = payload.max_marks_default
    else:
        db.add(ClassSubject(class_id=payload.class_id, subject_id=payload.subject_id,
                             max_marks_default=payload.max_marks_default))
    db.commit()
    return {"detail": "Subject linked to class."}


# ---------------------------------------------------------------- teachers
@router.post("/teachers", response_model=TeacherOut)
def create_teacher(payload: TeacherCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username already taken.")
    new_user = User(username=payload.username, password_hash=hash_password(payload.password), role=RoleEnum.TEACHER)
    db.add(new_user)
    db.flush()
    teacher = Teacher(
        user_id=new_user.id, full_name=payload.full_name, email=payload.email,
        phone=payload.phone, is_class_teacher=payload.is_class_teacher,
    )
    db.add(teacher)
    db.add(AuditLog(actor_user_id=user.id, action="CREATE_TEACHER", details={"username": payload.username}))
    db.commit()
    db.refresh(teacher)
    return TeacherOut(id=str(teacher.id), username=new_user.username, full_name=teacher.full_name,
                       email=teacher.email, is_active=new_user.is_active)


@router.get("/teachers", response_model=list[TeacherOut])
def list_teachers(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    teachers = db.query(Teacher).all()
    return [TeacherOut(id=str(t.id), username=t.user.username, full_name=t.full_name,
                        email=t.email, is_active=t.user.is_active) for t in teachers]


@router.post("/teacher-assignments")
def assign_teacher(payload: TeacherAssignmentCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing = db.query(TeacherAssignment).filter(
        TeacherAssignment.teacher_id == payload.teacher_id,
        TeacherAssignment.section_id == payload.section_id,
        TeacherAssignment.subject_id == payload.subject_id,
    ).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assignment already exists.")
    db.add(TeacherAssignment(teacher_id=payload.teacher_id, section_id=payload.section_id, subject_id=payload.subject_id))
    db.add(AuditLog(actor_user_id=user.id, action="ASSIGN_TEACHER", details={
        "teacher_id": payload.teacher_id, "section_id": payload.section_id,
    }))
    db.commit()
    return {"detail": "Teacher assigned to section."}


@router.patch("/teachers/{teacher_id}/status")
def toggle_teacher_active(teacher_id: str, is_active: bool, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id).first()
    if not teacher:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found.")
    teacher.user.is_active = is_active
    db.commit()
    return {"detail": "Teacher status updated."}


# ---------------------------------------------------------------- students (manual add/update; bulk creation happens via Excel upload)
@router.post("/students", response_model=StudentOut)
def create_student(payload: StudentCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    existing_enrollment = db.query(StudentEnrollment).filter(
        StudentEnrollment.section_id == payload.section_id, StudentEnrollment.roll_number == payload.roll_number
    ).first()
    if existing_enrollment:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                             detail="A student with this Roll Number already exists in this section.")

    new_user = User(username=payload.roll_number, password_hash=hash_password(payload.date_of_birth), role=RoleEnum.STUDENT)
    db.add(new_user)
    db.flush()
    student = Student(
        user_id=new_user.id, full_name=payload.full_name, date_of_birth=payload.date_of_birth,
        guardian_name=payload.guardian_name, guardian_phone=payload.guardian_phone,
        admission_number=payload.admission_number,
    )
    db.add(student)
    db.flush()
    db.add(StudentEnrollment(student_id=student.id, section_id=payload.section_id, roll_number=payload.roll_number))
    db.add(AuditLog(actor_user_id=user.id, action="CREATE_STUDENT", details={"roll_number": payload.roll_number}))
    db.commit()
    db.refresh(student)

    return StudentOut(id=str(student.id), full_name=student.full_name, roll_number=payload.roll_number,
                       username=new_user.username, is_active=new_user.is_active)


@router.get("/students", response_model=PaginatedResponse[StudentOut])
def list_students(
    section_id: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 25,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Paginated + searchable student listing. Search matches on name, roll
    number, or username so this stays usable once the school has hundreds
    or thousands of students across multiple academic years.
    """
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)

    query = (
        db.query(StudentEnrollment)
        .join(Student, Student.id == StudentEnrollment.student_id)
        .join(User, User.id == Student.user_id)
        .filter(StudentEnrollment.is_current == True)  # noqa: E712
    )
    if section_id:
        query = query.filter(StudentEnrollment.section_id == section_id)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            (Student.full_name.ilike(pattern)) |
            (StudentEnrollment.roll_number.ilike(pattern)) |
            (User.username.ilike(pattern))
        )

    total = query.count()
    enrollments = query.order_by(StudentEnrollment.roll_number.asc()).offset((page - 1) * page_size).limit(page_size).all()

    items = [
        StudentOut(id=str(e.student.id), full_name=e.student.full_name, roll_number=e.roll_number,
                   username=e.student.user.username, is_active=e.student.user.is_active)
        for e in enrollments
    ]

    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.patch("/students/{student_id}/status")
def toggle_student_active(student_id: str, is_active: bool, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    student.user.is_active = is_active
    db.commit()
    return {"detail": "Student status updated."}


# ---------------------------------------------------------------- uploads & audit
@router.get("/uploads")
def all_uploads(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    uploads = db.query(ExcelUpload).order_by(ExcelUpload.created_at.desc()).limit(100).all()
    return [{
        "id": str(u.id), "filename": u.original_filename, "status": u.status.value,
        "total_rows": u.total_rows, "success_count": u.success_count, "failure_count": u.failure_count,
        "created_at": u.created_at.isoformat(),
    } for u in uploads]


@router.get("/audit-logs")
def audit_logs(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(200).all()
    return [{
        "id": str(l.id), "action": l.action, "details": l.details, "created_at": l.created_at.isoformat(),
    } for l in logs]
