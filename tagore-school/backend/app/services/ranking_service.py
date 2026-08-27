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

from app.models.exam import Mark


@dataclass
class RankedStudent:
    student_id: str
    total_obtained: float
    total_max: float
    percentage: float
    rank: int


def compute_exam_rankings(db: Session, exam_id) -> List[RankedStudent]:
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
        total_max = float(total_max or 0)
        percentage = round((total_obtained / total_max) * 100, 2) if total_max > 0 else 0.0
        scored.append((student_id, total_obtained, total_max, percentage))

    # Sort by total marks obtained, descending (percentage is derived from the
    # same subject set per exam, so ranking by total is equivalent and stable).
    scored.sort(key=lambda r: r[1], reverse=True)

    ranked: List[RankedStudent] = []
    current_rank = 0
    previous_score = None
    for idx, (student_id, total_obtained, total_max, percentage) in enumerate(scored, start=1):
        if total_obtained != previous_score:
            current_rank = idx
            previous_score = total_obtained
        ranked.append(RankedStudent(
            student_id=str(student_id),
            total_obtained=total_obtained,
            total_max=total_max,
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
