from datetime import date
from typing import List, Optional
from pydantic import BaseModel


class StudentProfileOut(BaseModel):
    student_id: str
    full_name: str
    roll_number: str
    class_name: str
    section_name: str
    academic_year: str

    class Config:
        from_attributes = True


class ExamSummaryOut(BaseModel):
    exam_id: str
    exam_name: str
    exam_date: Optional[date] = None
    total_obtained: float
    total_max: float
    percentage: float
    rank: Optional[int] = None


class SubjectMarkOut(BaseModel):
    subject_name: str
    marks_obtained: float
    max_marks: float


class ExamDetailOut(BaseModel):
    exam_id: str
    exam_name: str
    exam_date: Optional[date] = None
    subjects: List[SubjectMarkOut]
    total_obtained: float
    total_max: float
    percentage: float
    rank: Optional[int] = None
    total_students: Optional[int] = None


class LeaderboardEntryOut(BaseModel):
    rank: int
    full_name: str
    roll_number: str
    total_obtained: float
    percentage: float
    is_me: bool = False


class SubjectTopperOut(BaseModel):
    subject_name: str
    student_name: str
    roll_number: str
    marks_obtained: float
    max_marks: float
    percentage: float
    is_me: bool = False


class PerformanceTrendPointOut(BaseModel):
    exam_name: str
    exam_date: Optional[date] = None
    percentage: float


class PerformanceOut(BaseModel):
    strongest_subject: Optional[str] = None
    weakest_subject: Optional[str] = None
    highest_mark_subject: Optional[str] = None
    highest_mark_value: Optional[float] = None
    trend_direction: Optional[str] = None  # IMPROVING / DECLINING / STABLE
    trend_points: List[PerformanceTrendPointOut] = []
    subject_averages: dict = {}


class PredictionOut(BaseModel):
    predicted_min: Optional[float] = None
    predicted_max: Optional[float] = None
    predicted_max_total: Optional[float] = None
    projected_score: Optional[float] = None
    confidence: Optional[str] = None
    trend: Optional[str] = None
    class_name: Optional[str] = None
    insights: list = []
    disclaimer: str = (
        "This AI-estimated range is based on your internal examination performance. "
        "It is NOT an official board result. Actual results depend on board exam performance."
    )
