from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.api.v1.deps import require_student
from app.models.user import User
from app.models.academic import StudentEnrollment, Section, SchoolClass, AcademicYear
from app.models.exam import Exam, Mark
from app.services.ranking_service import compute_exam_rankings, get_student_rank
from app.services.analytics_service import student_performance, compute_subject_toppers
from app.services.prediction_service import predict_for_student
from app.schemas.student import (
    StudentProfileOut, ExamSummaryOut, ExamDetailOut, SubjectMarkOut,
    LeaderboardEntryOut, SubjectTopperOut, PerformanceOut, PredictionOut,
)

router = APIRouter(prefix="/students", tags=["Student Portal"])


def _current_enrollment(db: Session, student) -> StudentEnrollment:
    enrollment = (
        db.query(StudentEnrollment)
        .filter(StudentEnrollment.student_id == student.id, StudentEnrollment.is_current == True)  # noqa: E712
        .order_by(StudentEnrollment.created_at.desc())
        .first()
    )
    if not enrollment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active enrollment found for this student.")
    return enrollment


@router.get("/me", response_model=StudentProfileOut)
def get_my_profile(user: User = Depends(require_student), db: Session = Depends(get_db)):
    student = user.student
    enrollment = _current_enrollment(db, student)
    section = db.query(Section).filter(Section.id == enrollment.section_id).first()
    school_class = db.query(SchoolClass).filter(SchoolClass.id == section.class_id).first()
    academic_year = db.query(AcademicYear).filter(AcademicYear.id == school_class.academic_year_id).first()

    return StudentProfileOut(
        student_id=str(student.id),
        full_name=student.full_name,
        roll_number=enrollment.roll_number,
        class_name=school_class.name,
        section_name=section.name,
        academic_year=academic_year.label,
    )


@router.get("/me/exams", response_model=list[ExamSummaryOut])
def list_my_exams(user: User = Depends(require_student), db: Session = Depends(get_db)):
    student = user.student
    enrollment = _current_enrollment(db, student)

    exams = db.query(Exam).filter(Exam.section_id == enrollment.section_id).order_by(
        Exam.exam_date.asc().nullslast(), Exam.created_at.asc()
    ).all()

    summaries = []
    for exam in exams:
        marks = db.query(Mark).filter(Mark.student_id == student.id, Mark.exam_id == exam.id).all()
        if not marks:
            continue
        total_obtained = sum(float(m.marks_obtained) for m in marks)
        total_max = sum(float(m.max_marks) for m in marks)
        percentage = round((total_obtained / total_max) * 100, 2) if total_max else 0.0
        rank_info = get_student_rank(db, exam.id, student.id)
        summaries.append(ExamSummaryOut(
            exam_id=str(exam.id), exam_name=exam.name, exam_date=exam.exam_date,
            total_obtained=total_obtained, total_max=total_max, percentage=percentage,
            rank=rank_info.rank if rank_info else None,
        ))
    return summaries


@router.get("/me/exams/{exam_id}", response_model=ExamDetailOut)
def get_exam_detail(exam_id: str, user: User = Depends(require_student), db: Session = Depends(get_db)):
    student = user.student
    enrollment = _current_enrollment(db, student)

    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.section_id == enrollment.section_id).first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found.")

    marks = db.query(Mark).filter(Mark.student_id == student.id, Mark.exam_id == exam.id).all()
    if not marks:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No marks recorded for you in this exam.")

    subjects = [SubjectMarkOut(subject_name=m.subject.name, marks_obtained=float(m.marks_obtained),
                                max_marks=float(m.max_marks)) for m in marks]
    total_obtained = sum(s.marks_obtained for s in subjects)
    total_max = sum(s.max_marks for s in subjects)
    percentage = round((total_obtained / total_max) * 100, 2) if total_max else 0.0

    rank_info = get_student_rank(db, exam.id, student.id)
    total_students = len(compute_exam_rankings(db, exam.id))

    return ExamDetailOut(
        exam_id=str(exam.id), exam_name=exam.name, exam_date=exam.exam_date,
        subjects=subjects, total_obtained=total_obtained, total_max=total_max,
        percentage=percentage, rank=rank_info.rank if rank_info else None,
        total_students=total_students,
    )


@router.get("/me/rank")
def get_my_overall_rank(exam_id: str, user: User = Depends(require_student), db: Session = Depends(get_db)):
    student = user.student
    rank_info = get_student_rank(db, exam_id, student.id)
    if not rank_info:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No rank available for this exam yet.")
    return rank_info


@router.get("/me/leaderboard", response_model=list[LeaderboardEntryOut])
def get_my_class_leaderboard(exam_id: str, user: User = Depends(require_student), db: Session = Depends(get_db)):
    """
    Top 5 leaderboard, scoped strictly to the requesting student's own class
    and section. Only name, roll number, total marks, percentage, and rank
    are exposed - no subject-level detail of OTHER students is ever returned.
    """
    student = user.student
    enrollment = _current_enrollment(db, student)

    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.section_id == enrollment.section_id).first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found for your class/section.")

    rankings = compute_exam_rankings(db, exam.id)[:5]

    from app.models.user import Student as StudentModel
    result = []
    for r in rankings:
        s = db.query(StudentModel).filter(StudentModel.id == r.student_id).first()
        enr = db.query(StudentEnrollment).filter(
            StudentEnrollment.student_id == r.student_id, StudentEnrollment.section_id == enrollment.section_id
        ).first()
        result.append(LeaderboardEntryOut(
            rank=r.rank, full_name=s.full_name, roll_number=enr.roll_number if enr else "",
            total_obtained=r.total_obtained, percentage=r.percentage,
            is_me=(str(r.student_id) == str(student.id)),
        ))
    return result


@router.get("/me/subject-toppers", response_model=list[SubjectTopperOut])
def get_my_class_subject_toppers(exam_id: str, user: User = Depends(require_student), db: Session = Depends(get_db)):
    """
    Returns the highest-scoring student for each subject in the requesting student's section.
    """
    student = user.student
    enrollment = _current_enrollment(db, student)

    exam = db.query(Exam).filter(Exam.id == exam_id, Exam.section_id == enrollment.section_id).first()
    if not exam:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found for your class/section.")

    raw_toppers = compute_subject_toppers(db, exam.id, enrollment.section_id)
    return [
        SubjectTopperOut(
            subject_name=t["subject_name"],
            student_name=t["student_name"],
            roll_number=t["roll_number"],
            marks_obtained=t["marks_obtained"],
            max_marks=t["max_marks"],
            percentage=t["percentage"],
            is_me=(t["student_id"] == str(student.id)),
        )
        for t in raw_toppers
    ]


@router.get("/me/performance", response_model=PerformanceOut)
def get_my_performance(user: User = Depends(require_student), db: Session = Depends(get_db)):
    student = user.student
    enrollment = _current_enrollment(db, student)
    perf = student_performance(db, student.id, enrollment.section_id)
    return PerformanceOut(**perf)


@router.get("/me/prediction", response_model=PredictionOut)
def get_my_prediction(user: User = Depends(require_student), db: Session = Depends(get_db)):
    student = user.student
    enrollment = _current_enrollment(db, student)
    result = predict_for_student(db, student.id, enrollment.section_id)
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                             detail="Not enough examination history yet to generate a prediction.")
    return PredictionOut(**result)
