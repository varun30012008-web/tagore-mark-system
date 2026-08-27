from datetime import date
from typing import List, Optional, Generic, TypeVar
from pydantic import BaseModel

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int


class AssignedSectionOut(BaseModel):
    section_id: str
    class_name: str
    section_name: str
    academic_year: str
    student_count: int


class UploadErrorOut(BaseModel):
    row_number: int
    message: str


class ExcelUploadResultOut(BaseModel):
    upload_id: str
    status: str
    total_rows: int
    success_count: int
    failure_count: int
    errors: List[UploadErrorOut] = []


class UploadHistoryItemOut(BaseModel):
    upload_id: str
    original_filename: str
    status: str
    section_label: Optional[str] = None
    exam_name: Optional[str] = None
    total_rows: int
    success_count: int
    failure_count: int
    created_at: str


class SubjectTopperOut(BaseModel):
    subject_name: str
    student_name: str
    roll_number: str
    marks_obtained: float
    max_marks: float
    percentage: float


class SubjectRankEntry(BaseModel):
    rank: int
    student_name: str
    roll_number: str
    marks_obtained: float
    max_marks: float
    percentage: float


class ClassAnalyticsOut(BaseModel):
    exam_name: str
    total_students: int
    students_with_marks: int
    class_average_percentage: float
    highest_percentage: float
    lowest_percentage: float
    subject_averages: dict
    top_performers: list
    students_needing_support: list
    subject_toppers: List[SubjectTopperOut] = []
    subject_rankings: dict[str, List[SubjectRankEntry]] = {}


