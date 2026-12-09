from collections import defaultdict
from typing import List
from uuid import UUID

from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.exam import Mark, Exam
from app.models.academic import StudentEnrollment, Subject
from app.models.user import Student
from app.services.ranking_service import compute_exam_rankings


def class_analytics(db: Session, section_id, exam_id, subject_ids: set[UUID] | None = None) -> dict:
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    total_students = db.query(StudentEnrollment).filter(
        StudentEnrollment.section_id == section_id, StudentEnrollment.is_current == True  # noqa: E712
    ).count()

    rankings = compute_exam_rankings(db, exam_id)
    students_with_marks = len(rankings)

    percentages = [r.percentage for r in rankings]
    class_average = round(sum(percentages) / len(percentages), 2) if percentages else 0.0
    highest = max(percentages) if percentages else 0.0
    lowest = min(percentages) if percentages else 0.0

    subject_query = (
        db.query(Subject.id, Subject.name, func.avg(Mark.marks_obtained), func.avg(Mark.max_marks))
        .join(Mark, Mark.subject_id == Subject.id)
        .filter(Mark.exam_id == exam_id)
        .group_by(Subject.id, Subject.name)
    )
    if subject_ids is not None:
        subject_query = subject_query.filter(Subject.id.in_(subject_ids))
    subject_rows = subject_query.all()
    subject_averages = {}
    for _, name, avg_obtained, avg_max in subject_rows:
        avg_obtained = float(avg_obtained or 0)
        avg_max = float(avg_max or 1)
        subject_averages[name] = round((avg_obtained / avg_max) * 100, 2) if avg_max else 0.0

    students_by_id = {
        str(s.id): s.full_name
        for s in db.query(Student).join(
            StudentEnrollment, StudentEnrollment.student_id == Student.id
        ).filter(StudentEnrollment.section_id == section_id).all()
    }

    top_performers = [
        {"full_name": students_by_id.get(r.student_id, "Unknown"), "percentage": r.percentage, "rank": r.rank}
        for r in rankings[:5]
    ]
    students_needing_support = [
        {"full_name": students_by_id.get(r.student_id, "Unknown"), "percentage": r.percentage}
        for r in sorted(rankings, key=lambda r: r.percentage)[:5]
    ]

    if subject_ids is not None:
        top_performers = []
        students_needing_support = []

    subject_toppers = compute_subject_toppers(db, exam_id, section_id, subject_ids)

    return {
        "exam_name": exam.name if exam else "",
        "total_students": total_students,
        "students_with_marks": students_with_marks,
        "class_average_percentage": class_average,
        "highest_percentage": highest,
        "lowest_percentage": lowest,
        "subject_averages": subject_averages,
        "top_performers": top_performers,
        "students_needing_support": students_needing_support,
        "subject_toppers": subject_toppers,
        "subject_rankings": compute_subject_rankings(db, exam_id, section_id, subject_ids),
    }


def compute_subject_toppers(db: Session, exam_id, section_id=None, subject_ids: set[UUID] | None = None) -> list:
    """
    Finds the highest-scoring student in each subject for the specified exam.
    Returns a list of dicts with subject_name, student_name, roll_number, marks_obtained, max_marks, percentage.
    """
    query = (
        db.query(Mark, Subject.name, Student.full_name, StudentEnrollment.roll_number, Student.id)
        .join(Subject, Mark.subject_id == Subject.id)
        .join(Student, Mark.student_id == Student.id)
        .join(StudentEnrollment, StudentEnrollment.student_id == Student.id)
        .filter(Mark.exam_id == exam_id)
    )
    if section_id:
        query = query.filter(StudentEnrollment.section_id == section_id)
    if subject_ids is not None:
        query = query.filter(Mark.subject_id.in_(subject_ids))

    rows = query.all()
    by_subject = defaultdict(list)
    for mark, sub_name, s_name, roll, s_id in rows:
        pct = (float(mark.marks_obtained) / float(mark.max_marks) * 100) if float(mark.max_marks) > 0 else 0.0
        by_subject[sub_name].append({
            "subject_name": sub_name,
            "student_name": s_name,
            "roll_number": roll or "",
            "marks_obtained": float(mark.marks_obtained),
            "max_marks": float(mark.max_marks),
            "percentage": round(pct, 2),
            "student_id": str(s_id),
        })

    toppers = []
    for sub_name in sorted(by_subject.keys()):
        candidates = sorted(by_subject[sub_name], key=lambda x: (x["marks_obtained"], x["percentage"]), reverse=True)
        if candidates:
            toppers.append(candidates[0])
    return toppers


def compute_subject_rankings(db: Session, exam_id, section_id=None, subject_ids: set[UUID] | None = None) -> dict:
    """
    Generates full sorted student rankings for every subject in the exam.
    Enables each teacher to view the complete student leaderboard for their specific subject.
    """
    query = (
        db.query(Mark, Subject.name, Student.full_name, StudentEnrollment.roll_number, Student.id)
        .join(Subject, Mark.subject_id == Subject.id)
        .join(Student, Mark.student_id == Student.id)
        .join(StudentEnrollment, StudentEnrollment.student_id == Student.id)
        .filter(Mark.exam_id == exam_id)
    )
    if section_id:
        query = query.filter(StudentEnrollment.section_id == section_id)
    if subject_ids is not None:
        query = query.filter(Mark.subject_id.in_(subject_ids))

    rows = query.all()
    by_subject = defaultdict(list)
    for mark, sub_name, s_name, roll, s_id in rows:
        pct = (float(mark.marks_obtained) / float(mark.max_marks) * 100) if float(mark.max_marks) > 0 else 0.0
        by_subject[sub_name].append({
            "student_name": s_name,
            "roll_number": roll or "",
            "marks_obtained": float(mark.marks_obtained),
            "max_marks": float(mark.max_marks),
            "percentage": round(pct, 2),
        })

    rankings = {}
    for sub_name, students in by_subject.items():
        sorted_students = sorted(students, key=lambda x: (x["marks_obtained"], x["percentage"]), reverse=True)
        ranked_list = []
        current_rank = 0
        previous_score = None
        for i, s in enumerate(sorted_students, start=1):
            if s["marks_obtained"] != previous_score:
                current_rank = i
                previous_score = s["marks_obtained"]
            ranked_list.append({
                "rank": current_rank,
                "student_name": s["student_name"],
                "roll_number": s["roll_number"],
                "marks_obtained": s["marks_obtained"],
                "max_marks": s["max_marks"],
                "percentage": s["percentage"],
            })
        rankings[sub_name] = ranked_list

    return rankings




def student_performance(db: Session, student_id, section_id) -> dict:
    """
    Cross-exam performance analysis for one student: strongest/weakest subject,
    trend across exams over time, subject averages.
    """
    exams = (
        db.query(Exam)
        .filter(Exam.section_id == section_id)
        .order_by(Exam.exam_date.asc().nullslast(), Exam.created_at.asc())
        .all()
    )

    # Determine if this class has a fixed board total (TN State Board)
    from app.models.academic import Section
    section = db.query(Section).filter(Section.id == section_id).first()
    fixed_total_max = None
    if section and section.school_class:
        cls_name = section.school_class.name
        if cls_name == "10":
            fixed_total_max = 500.0
        elif cls_name in ["11", "12"]:
            fixed_total_max = 600.0

    trend_points = []
    subject_totals = defaultdict(lambda: [0.0, 0.0])  # subject -> [obtained_sum, max_sum]

    for exam in exams:
        marks = db.query(Mark).filter(Mark.student_id == student_id, Mark.exam_id == exam.id).all()
        if not marks:
            continue
        total_obtained = sum(float(m.marks_obtained) for m in marks)
        total_max = sum(float(m.max_marks) for m in marks)
        actual_max = fixed_total_max if fixed_total_max is not None else total_max
        percentage = round((total_obtained / actual_max) * 100, 2) if actual_max else 0.0
        trend_points.append({"exam_name": exam.name, "exam_date": exam.exam_date, "percentage": percentage})

        for m in marks:
            subject_totals[m.subject.name][0] += float(m.marks_obtained)
            subject_totals[m.subject.name][1] += float(m.max_marks)

    subject_averages = {
        name: round((obtained / max_) * 100, 2) if max_ else 0.0
        for name, (obtained, max_) in subject_totals.items()
    }

    strongest = max(subject_averages, key=subject_averages.get) if subject_averages else None
    weakest = min(subject_averages, key=subject_averages.get) if subject_averages else None

    trend_direction = "STABLE"
    if len(trend_points) >= 2:
        first, last = trend_points[0]["percentage"], trend_points[-1]["percentage"]
        if last - first >= 3:
            trend_direction = "IMPROVING"
        elif first - last >= 3:
            trend_direction = "DECLINING"

    highest_mark_subject, highest_mark_value = None, None
    if subject_averages:
        highest_mark_subject = max(subject_averages, key=subject_averages.get)
        highest_mark_value = subject_averages[highest_mark_subject]

    return {
        "strongest_subject": strongest,
        "weakest_subject": weakest,
        "highest_mark_subject": highest_mark_subject,
        "highest_mark_value": highest_mark_value,
        "trend_direction": trend_direction,
        "trend_points": trend_points,
        "subject_averages": subject_averages,
    }
