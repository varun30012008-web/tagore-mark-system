from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy import func

from app.ml.predictor import HeuristicPredictor
from app.models.system import Prediction
from app.models.exam import Mark, Exam
from app.services.analytics_service import student_performance


_predictor = HeuristicPredictor()


def _compute_board_max_total(db: Session, student_id, section_id) -> float:
    """
    Dynamically compute the max total marks from the student's most recent exam.
    This handles any exam structure: 500, 600, 700, etc. based on actual subjects.
    Falls back to a sensible default if no data is found.
    """
    # Get the most recent exam in this section that this student has marks for
    latest_exam = (
        db.query(Exam)
        .filter(Exam.section_id == section_id)
        .join(Mark, Mark.exam_id == Exam.id)
        .filter(Mark.student_id == student_id)
        .order_by(Exam.exam_date.desc().nullslast(), Exam.created_at.desc())
        .first()
    )
    if not latest_exam:
        return 500.0  # sensible fallback

    # Sum the max_marks across all subjects for this student in this exam
    total_max = (
        db.query(func.sum(Mark.max_marks))
        .filter(Mark.exam_id == latest_exam.id, Mark.student_id == student_id)
        .scalar()
    )
    return float(total_max) if total_max else 500.0


def predict_for_student(db: Session, student_id, section_id, persist: bool = True) -> dict | None:
    perf = student_performance(db, student_id, section_id)
    history = [p["percentage"] for p in perf["trend_points"]]

    result = _predictor.predict(history)
    if result is None:
        return None

    # Dynamic max total based on actual exam structure
    board_max_total = _compute_board_max_total(db, student_id, section_id)

    predicted_min = round(result.predicted_min_pct / 100 * board_max_total, 1)
    predicted_max = round(result.predicted_max_pct / 100 * board_max_total, 1)

    if persist:
        db.add(Prediction(
            student_id=student_id,
            predicted_min=Decimal(str(predicted_min)),
            predicted_max=Decimal(str(predicted_max)),
            predicted_max_total=Decimal(str(board_max_total)),
            confidence=result.confidence,
            trend=result.trend,
            model_version=result.model_version,
            details={"history": history, "board_max_total": board_max_total},
        ))
        db.commit()

    return {
        "predicted_min": predicted_min,
        "predicted_max": predicted_max,
        "predicted_max_total": board_max_total,
        "confidence": result.confidence,
        "trend": result.trend,
        "disclaimer": (
            "This prediction is an estimated range based on available examination performance. "
            "It is NOT an official or guaranteed board result."
        ),
    }
