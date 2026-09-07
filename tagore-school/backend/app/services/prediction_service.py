"""
Prediction Service — uses AdvancedPredictor (v2) with robust class-level detection.

Board max totals (TN State Board):
  10th  = 500
  11th  = 600
  12th  = 600

The class name is resolved via an EXPLICIT DB query (never lazy-loaded ORM
chain) to guarantee correctness even if SQLAlchemy session / relationship
loading differs across call sites.
"""
from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy import func, text

from app.ml.predictor import HeuristicPredictor
from app.models.system import Prediction
from app.models.exam import Mark, Exam
from app.models.academic import Section, SchoolClass
from app.services.analytics_service import student_performance


_predictor = HeuristicPredictor()


def _get_class_name_for_section(db: Session, section_id) -> str | None:
    """
    Reliably fetch the class name for a section via explicit JOIN query.
    Returns e.g. '10', '11', '12' or None.
    """
    row = (
        db.query(SchoolClass.name)
        .join(Section, Section.class_id == SchoolClass.id)
        .filter(Section.id == section_id)
        .first()
    )
    return row[0] if row else None


def _board_max_for_class(class_name: str | None) -> float:
    """Return the official TN State Board maximum total for a given class name."""
    if class_name == "10":
        return 500.0
    if class_name in ("11", "12"):
        return 600.0
    # Unknown class → dynamic fallback (sum of subject max marks)
    return None  # caller must compute dynamically


def _dynamic_max_total(db: Session, student_id, section_id) -> float:
    """
    Fallback: sum max_marks from the most recent exam the student sat.
    Used only when class name is not recognised.
    """
    latest_exam = (
        db.query(Exam)
        .filter(Exam.section_id == section_id)
        .join(Mark, Mark.exam_id == Exam.id)
        .filter(Mark.student_id == student_id)
        .order_by(Exam.exam_date.desc().nullslast(), Exam.created_at.desc())
        .first()
    )
    if not latest_exam:
        return 500.0
    total_max = (
        db.query(func.sum(Mark.max_marks))
        .filter(Mark.exam_id == latest_exam.id, Mark.student_id == student_id)
        .scalar()
    )
    return float(total_max) if total_max else 500.0


def predict_for_student(db: Session, student_id, section_id, persist: bool = True) -> dict | None:
    # --- 1. Get performance history and subject averages
    perf = student_performance(db, student_id, section_id)
    history = [p["percentage"] for p in perf["trend_points"]]
    subject_averages = perf.get("subject_averages", {})

    if not history:
        return None

    # --- 2. Determine board max total (class-aware)
    class_name = _get_class_name_for_section(db, section_id)
    board_max = _board_max_for_class(class_name)
    if board_max is None:
        board_max = _dynamic_max_total(db, student_id, section_id)

    # --- 3. Run advanced AI prediction
    result = _predictor.predict(
        percentage_history=history,
        subject_averages=subject_averages,
        board_max=board_max,
    )
    if result is None:
        return None

    predicted_min = round(result.predicted_min_pct / 100 * board_max, 1)
    predicted_max = round(result.predicted_max_pct / 100 * board_max, 1)
    projected_score = round(result.projected_pct / 100 * board_max, 1)

    # --- 4. Persist
    if persist:
        db.add(Prediction(
            student_id=student_id,
            predicted_min=Decimal(str(predicted_min)),
            predicted_max=Decimal(str(predicted_max)),
            predicted_max_total=Decimal(str(board_max)),
            confidence=result.confidence,
            trend=result.trend,
            model_version=result.model_version,
            details={
                "history": history,
                "board_max_total": board_max,
                "class_name": class_name,
                "projected_score": projected_score,
                "insights": result.insights,
            },
        ))
        db.commit()

    return {
        "predicted_min": predicted_min,
        "predicted_max": predicted_max,
        "predicted_max_total": board_max,
        "projected_score": projected_score,
        "confidence": result.confidence,
        "trend": result.trend,
        "class_name": class_name,
        "insights": result.insights,
        "disclaimer": (
            "This is an AI-estimated range based on your internal examination performance. "
            "It is NOT an official board score. Actual results depend on board exam performance."
        ),
    }
