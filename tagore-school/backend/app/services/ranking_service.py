"""
Ranking is always scoped to (academic_year, class, section, exam) - students
are NEVER compared across unrelated classes/sections/exams.

Tie-handling rule: STANDARD COMPETITION RANKING ("1224").
If two students tie for 1st place, both get rank 1, and the next student
gets rank 3 (not 2). This is the most common, least-surprising convention
for school leaderboards and is applied consistently everywhere.
"""
from dataclasses import dataclass
from typing import List
from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.exam import Mark, Exam
from app.models.academic import Section, SchoolClass


@dataclass
class RankedStudent:
    student_id: str
    total_obtained: float
    total_max: float
    percentage: float
    rank: int


def _get_board_max_for_exam(db: Session, exam_id) -> float | None:
    """
    Explicitly resolve the board max total for an exam's class.
    Returns 500 for class 10, 600 for class 11/12, None for unknown.
    """
    row = (
        db.query(SchoolClass.name)
        .join(Section, Section.class_id == SchoolClass.id)
        .join(Exam, Exam.section_id == Section.id)
        .filter(Exam.id == exam_id)
        .first()
    )
    if not row:
        return None
    class_name = row[0]
    if class_name == "10":
        return 500.0
    if class_name in ("11", "12"):
        return 600.0
    return None  # use dynamic sum


def compute_exam_rankings(db: Session, exam_id) -> List[RankedStudent]:
    fixed_total_max = _get_board_max_for_exam(db, exam_id)

    rows = (
        db.query(
            Mark.student_id,
            func.sum(Mark.marks_obtained).label("total_obtained"),
            func.sum(Mark.max_marks).label("total_max"),
        )
        .filter(Mark.exam_id == exam_id)
        .group_by(Mark.student_id)
        .all()
    )

    scored = []
    for student_id, total_obtained, total_max in rows:
        total_obtained = float(total_obtained or 0)
        actual_max = fixed_total_max if fixed_total_max is not None else float(total_max or 0)
        percentage = round((total_obtained / actual_max) * 100, 2) if actual_max > 0 else 0.0
        scored.append((student_id, total_obtained, actual_max, percentage))

    # Sort by total marks obtained, descending (percentage is derived from the
    # same subject set per exam, so ranking by total is equivalent and stable).
    scored.sort(key=lambda r: r[1], reverse=True)

    ranked: List[RankedStudent] = []
    current_rank = 0
    previous_score = None
    for idx, (student_id, total_obtained, actual_max, percentage) in enumerate(scored, start=1):
        if total_obtained != previous_score:
            current_rank = idx
            previous_score = total_obtained
        ranked.append(RankedStudent(
            student_id=str(student_id),
            total_obtained=total_obtained,
            total_max=actual_max,
            percentage=percentage,
            rank=current_rank,
        ))
    return ranked


def get_student_rank(db: Session, exam_id, student_id) -> RankedStudent | None:
    rankings = compute_exam_rankings(db, exam_id)
    for r in rankings:
        if r.student_id == str(student_id):
            return r
    return None
