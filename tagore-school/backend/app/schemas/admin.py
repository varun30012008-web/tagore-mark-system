from typing import Optional, List, Generic, TypeVar
from pydantic import BaseModel, EmailStr, Field

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    """Standard pagination envelope used by list endpoints expected to grow large over time."""
    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int


class AcademicYearCreate(BaseModel):
    label: str = Field(..., examples=["2026-2027"])
    is_active: bool = False


class AcademicYearOut(BaseModel):
    id: str
    label: str
    is_active: bool


class ClassCreate(BaseModel):
    academic_year_id: str
    name: str = Field(..., examples=["10"])


class ClassOut(BaseModel):
    id: str
    name: str
    academic_year_id: str


class SectionCreate(BaseModel):
    class_id: str
    name: str = Field(..., examples=["A"])


class SectionOut(BaseModel):
    id: str
    name: str
    class_id: str


class SubjectCreate(BaseModel):
    name: str
    code: Optional[str] = None


class SubjectOut(BaseModel):
    id: str
    name: str
    code: Optional[str] = None


class ClassSubjectLink(BaseModel):
    class_id: str
    subject_id: str
    max_marks_default: int = 100


class TeacherCreate(BaseModel):
    username: str
    password: str
    full_name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_class_teacher: bool = False


class TeacherOut(BaseModel):
    id: str
    username: str
    full_name: str
    email: Optional[str] = None
    is_active: bool


class TeacherAssignmentCreate(BaseModel):
    teacher_id: str
    section_id: str
    subject_id: Optional[str] = None


class StudentCreate(BaseModel):
    full_name: str
    date_of_birth: str = Field(..., examples=["15-08-2010"])
    roll_number: str
    section_id: str
    guardian_name: Optional[str] = None
    guardian_phone: Optional[str] = None
    admission_number: Optional[str] = None


class StudentOut(BaseModel):
    id: str
    full_name: str
    roll_number: str
    username: str
    is_active: bool


class AdminDashboardOut(BaseModel):
    total_students: int
    total_teachers: int
    total_classes: int
    total_sections: int
    total_exams: int
    recent_uploads: List[dict] = []
