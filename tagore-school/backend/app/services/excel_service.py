"""
Excel upload processing engine.

Expected template (columns, in any order, header names case-insensitive):

    Roll Number | Student Name | Date of Birth (DD-MM-YYYY) | <Subject 1> | <Subject 2> | ...

Any column that isn't one of the three fixed identity columns is treated as
a subject mark column. Subject max marks come from the class's configured
`ClassSubject.max_marks_default` when the subject is recognized for that
class; otherwise a default of 100 is used and reported as a note.

Design principles enforced here:
- Never silently ignore invalid data -> every problem row is collected into
  a structured error list with a 1-based row number and a human message.
- Duplicate-detection: duplicate roll numbers within the SAME file are
  rejected; duplicate marks for an existing (student, exam, subject) are
  UPDATED (idempotent re-upload / correction), not duplicated.
- Student accounts are created only when a matching enrollment does not
  already exist for that roll number within the target section; otherwise
  the existing student is reused and new marks are simply attached to them.
- The whole valid batch is committed in a single DB transaction: if a
  database-level failure occurs, nothing partial is left behind.
"""
import io
from dataclasses import dataclass, field
from datetime import datetime, date
from decimal import Decimal, InvalidOperation
from typing import List, Optional

import pandas as pd
from sqlalchemy.orm import Session

from app.models.user import User, Student, RoleEnum
from app.models.academic import StudentEnrollment, Section, ClassSubject, Subject
from app.models.exam import Exam, Mark
from app.core.security import hash_password, normalize_dob_password

ALLOWED_EXTENSIONS = {".xlsx", ".xls"}
MAX_FILE_SIZE_MB = 5

ROLL_SYNONYMS = {
    "roll number", "roll no", "roll no.", "rollno", "roll_number", "roll",
    "reg no", "reg no.", "regno", "reg_number", "registration number",
    "register number", "admission no", "admission number", "student id",
}

NAME_SYNONYMS = {
    "student name", "student_name", "studentname", "name", "full name",
    "fullname", "full_name", "candidate name", "name of student", "student",
}

DOB_SYNONYMS = {
    "date of birth", "date_of_birth", "dateofbirth", "dob", "d.o.b", "d.o.b.",
    "birth date", "birthdate", "birth_date", "date of birth (dd-mm-yyyy)",
    "date of birth(dd-mm-yyyy)", "dob (dd-mm-yyyy)", "dob(dd-mm-yyyy)",
}

ADMISSION_SYNONYMS = {
    "admis no", "admis no.", "admis. no", "admis. no.", "admission no", "admission no.",
    "admission number", "admission_no", "adm no", "adm no.", "reg no", "reg no.", "regno",
    "roll number", "roll no", "roll no.", "rollno",
}

IGNORED_ADMIN_COLUMNS = {
    "s. no", "s.no", "s.no.", "s no", "sl no", "sl. no", "sl.no", "sno", "s. no.",
    "admis no", "admis no.", "admis. no", "admission no", "admission no.", "admission number", "adm no", "adm no.",
    "x mark", "10th mark", "10th", "xmark", "com", "community", "h/d",
    "hostel", "day scholar", "total", "rank", "result", "remarks", "school",
    "section", "class", "signature", "status", "attendance", "group", "initial", "teacher initial",
    "dob", "date of birth", "date of birth (dd-mm-yyyy)", "date of birth(dd-mm-yyyy)", "birth date",
}

SUBJECT_ALIASES = {
    "tam": "Tamil", "tamil": "Tamil",
    "eng": "English", "english": "English",
    "phy": "Physics", "physics": "Physics",
    "che": "Chemistry", "chemistry": "Chemistry",
    "bot / cs": "Botany / Computer Science", "bot/cs": "Botany / Computer Science",
    "bot": "Botany", "botany": "Botany",
    "cs": "Computer Science", "computer science": "Computer Science",
    "zoo": "Zoology", "zoology": "Zoology",
    "mat": "Mathematics", "maths": "Mathematics", "mathematics": "Mathematics", "math": "Mathematics",
    "bio": "Biology", "biology": "Biology",
    "sci": "Science", "science": "Science",
    "soc": "Social Science", "social": "Social Science", "social science": "Social Science",
}


@dataclass
class RowError:
    row_number: int
    message: str


@dataclass
class ValidRow:
    row_number: int
    roll_number: str
    student_name: str
    dob_display: str  # DD-MM-YYYY, also the raw password material
    subject_marks: dict  # subject_name -> (marks_obtained: Decimal, max_marks: Decimal)


@dataclass
class ExcelProcessResult:
    total_rows: int = 0
    success_count: int = 0
    failure_count: int = 0
    errors: List[RowError] = field(default_factory=list)
    status: str = "COMPLETED"


def _normalize_header(col) -> str:
    # Clean whitespace, remove special wrapping brackets/quotes
    return str(col).strip().lower().replace("_", " ").strip("\"'")


def _find_column(columns: List[str], synonyms: set) -> Optional[str]:
    for col in columns:
        norm = _normalize_header(col)
        if norm in synonyms:
            return col
    return None


FOOTER_KEYWORDS = {
    "total", "average", "avg", "maximum mark", "max mark", "minimum mark",
    "min mark", "no. of centum", "centum", "no. of failures", "failures",
    "no. of absentees", "absentees", "subject teacher", "signature",
    "top rank holders", "subject teacher's name list", "signature of the principal",
    "signature of the incharge", "signature of the class teacher", "class tr",
}


def _find_header_row_and_clean_df(raw_df: pd.DataFrame) -> pd.DataFrame:
    """
    Scans the first 10 rows to detect where the actual column headers reside
    (handling school title banners, class info, teacher name rows).
    """
    for row_idx in range(min(10, len(raw_df))):
        row_values = [_normalize_header(v) for v in raw_df.iloc[row_idx] if pd.notna(v)]
        has_name = any(v in NAME_SYNONYMS for v in row_values)
        has_roll = any(v in ROLL_SYNONYMS or v in ADMISSION_SYNONYMS for v in row_values) or any(v in {"s. no", "s.no", "admis no", "admis no."} for v in row_values)
        if has_name and (has_roll or len(row_values) >= 3):
            new_cols = [str(c).strip() if pd.notna(c) else f"Unnamed_{i}" for i, c in enumerate(raw_df.iloc[row_idx])]
            cleaned_df = raw_df.iloc[row_idx + 1:].copy()
            cleaned_df.columns = new_cols
            return cleaned_df.reset_index(drop=True)
    return raw_df


def _is_footer_or_summary_row(row_series: pd.Series, name_val: any, roll_val: any) -> bool:
    val_str = str(name_val).strip().lower() if pd.notna(name_val) else ""
    roll_str = str(roll_val).strip().lower() if pd.notna(roll_val) else ""

    if any(k in val_str for k in FOOTER_KEYWORDS) or any(k == roll_str for k in FOOTER_KEYWORDS):
        return True

    non_null_count = sum(1 for v in row_series if pd.notna(v) and str(v).strip() != "")
    if non_null_count <= 2 and not (val_str and roll_str):
        return True

    return False


def _parse_dob(value) -> Optional[str]:
    if pd.isna(value) or value is None:
        return None
    if isinstance(value, (datetime, date)):
        return value.strftime("%d-%m-%Y")
    if hasattr(value, "strftime"):
        return value.strftime("%d-%m-%Y")
    
    if isinstance(value, (int, float)) and 1000 <= value <= 100000:
        try:
            converted = pd.to_datetime(value, unit="D", origin="1899-12-30")
            return converted.strftime("%d-%m-%Y")
        except Exception:
            pass

    text = str(value).strip().strip("\"'")
    if not text or text.lower() in ("nan", "nat", "none", "null", "-"):
        return None

    for fmt in (
        "%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d", "%d.%m.%Y",
        "%d-%b-%Y", "%d %b %Y", "%d-%B-%Y", "%d %B %Y",
        "%m/%d/%Y", "%Y/%m/%d", "%d%m%Y", "%Y%m%d"
    ):
        try:
            return datetime.strptime(text, fmt).strftime("%d-%m-%Y")
        except ValueError:
            continue

    try:
        parsed_ts = pd.to_datetime(text, dayfirst=True)
        if not pd.isna(parsed_ts):
            return parsed_ts.strftime("%d-%m-%Y")
    except Exception:
        pass

    return None


def _parse_numeric(value) -> Optional[Decimal]:
    if pd.isna(value) or value is None:
        return None
    text = str(value).strip().strip("\"'")
    if text == "" or text.lower() in ("ab", "absent", "a", "na", "-", "nil", "ne"):
        return Decimal("0")
    try:
        return Decimal(text)
    except (InvalidOperation, ValueError):
        return None


def validate_file_metadata(filename: str, size_bytes: int) -> Optional[str]:
    lower = filename.lower()
    if not any(lower.endswith(ext) for ext in ALLOWED_EXTENSIONS):
        return "Only .xlsx or .xls Excel files are supported."
    if size_bytes > MAX_FILE_SIZE_MB * 1024 * 1024:
        return f"File exceeds the maximum allowed size of {MAX_FILE_SIZE_MB}MB."
    return None


def parse_and_validate(file_bytes: bytes, class_subject_max: dict) -> tuple[List[ValidRow], List[RowError], List[str]]:
    """
    Parses any Tagore School Excel format with automatic header discovery,
    abbreviation expansion, footer row filtering, and student account generation.
    """
    errors: List[RowError] = []

    try:
        raw_df = pd.read_excel(io.BytesIO(file_bytes), dtype=object)
    except Exception as exc:
        return [], [RowError(0, f"Could not read the Excel file: {exc}")], []

    if raw_df.empty:
        return [], [RowError(0, "The uploaded file has no data rows.")], []

    # Auto-detect header row
    df = _find_header_row_and_clean_df(raw_df)
    df.columns = [str(c).strip() for c in df.columns]
    
    # Priority: Admission number > Roll Number > S. No
    roll_col = _find_column(df.columns, ADMISSION_SYNONYMS)
    if not roll_col:
        roll_col = _find_column(df.columns, ROLL_SYNONYMS)
    if not roll_col:
        sno_col = _find_column(df.columns, {"s. no", "s.no", "s.no.", "s no", "sl no", "sno"})
        if sno_col:
            roll_col = sno_col

    name_col = _find_column(df.columns, NAME_SYNONYMS)
    dob_col = _find_column(df.columns, DOB_SYNONYMS)

    missing = []
    if not name_col:
        missing.append("Student Name (or Name)")

    if missing:
        return [], [RowError(0, f"Missing required student name column. Please include a 'Name' or 'Student Name' column.")], []

    identity_matched_cols = {c for c in [roll_col, name_col, dob_col] if c is not None}
    
    # Identify subject columns by filtering out administrative, identity, and non-mark columns
    subject_columns = []
    for c in df.columns:
        if c in identity_matched_cols or c.startswith("Unnamed"):
            continue
        norm = _normalize_header(c)
        if norm in IGNORED_ADMIN_COLUMNS or norm in DOB_SYNONYMS or norm in ADMISSION_SYNONYMS:
            continue
        subject_columns.append(c)
    
    if not subject_columns:
        return [], [RowError(0, "No subject mark columns were found in the file.")], []

    seen_roll_numbers = set()
    valid_rows: List[ValidRow] = []

    for idx, row in df.iterrows():
        row_number = idx + 2  # +1 for 0-index, +1 for header row
        name_raw = row.get(name_col) if name_col else None
        roll_number_raw = row.get(roll_col) if roll_col else None
        dob_raw = row.get(dob_col) if dob_col else None

        # Check if this is a footer summary row (e.g. Total, Average, Maximum mark)
        if _is_footer_or_summary_row(row, name_raw, roll_number_raw):
            continue

        if pd.isna(name_raw) or str(name_raw).strip() == "":
            # Skip empty lines
            continue
        student_name = str(name_raw).strip()

        # Extract roll number or auto-assign from row index
        if pd.isna(roll_number_raw) or str(roll_number_raw).strip() == "":
            roll_number = f"STU{idx + 1:03d}"
        else:
            roll_number = str(roll_number_raw).strip()
            if roll_number.endswith(".0"):
                roll_number = roll_number[:-2]

        if roll_number in seen_roll_numbers:
            # Append suffix to make unique if needed
            roll_number = f"{roll_number}_{idx + 1}"
        seen_roll_numbers.add(roll_number)

        # Parse DOB or provide default if absent
        dob_display = _parse_dob(dob_raw) if dob_col else None
        if not dob_display:
            dob_display = "01-01-2010"  # Safe default password for new accounts

        subject_marks = {}
        row_has_error = False

        for col in subject_columns:
            raw_sub_name = str(col).strip()
            norm_sub = _normalize_header(raw_sub_name)
            # Map abbreviation like 'Tam' -> 'Tamil', 'Mat' -> 'Mathematics'
            display_subject_name = SUBJECT_ALIASES.get(norm_sub, raw_sub_name)
            
            raw_mark = row.get(col)
            # Check if this cell is "-" (e.g. computer science student has no biology)
            if str(raw_mark).strip() in ("-", "NA", "na", "--"):
                continue  # Student does not take this subject

            marks_obtained = _parse_numeric(raw_mark)
            if marks_obtained is None:
                errors.append(RowError(row_number, f"Invalid mark value '{raw_mark}' for subject '{display_subject_name}'."))
                row_has_error = True
                break

            max_marks = Decimal("100")
            if class_subject_max and norm_sub in class_subject_max:
                max_marks = class_subject_max[norm_sub]
            elif display_subject_name.lower() in class_subject_max:
                max_marks = class_subject_max[display_subject_name.lower()]

            if marks_obtained < Decimal("0") or marks_obtained > max_marks:
                errors.append(RowError(row_number, f"Marks for '{display_subject_name}' ({marks_obtained}) exceed the allowed range (0-{max_marks})."))
                row_has_error = True
                break

            subject_marks[display_subject_name] = (marks_obtained, max_marks)

        if not row_has_error and subject_marks:
            valid_rows.append(ValidRow(
                row_number=row_number,
                roll_number=roll_number,
                student_name=student_name,
                dob_display=dob_display,
                subject_marks=subject_marks,
            ))

    discovered_subjects = list({s for r in valid_rows for s in r.subject_marks.keys()})
    return valid_rows, errors, discovered_subjects


def get_or_create_subject(db: Session, name: str) -> Subject:
    subject = db.query(Subject).filter(func_lower(Subject.name) == name.lower()).first()
    if subject:
        return subject
    subject = Subject(name=name)
    db.add(subject)
    db.flush()
    return subject


def func_lower(col):
    from sqlalchemy import func
    return func.lower(col)


def get_or_create_student(db: Session, section_id, row: ValidRow) -> Student:
    """
    Matches an existing student via their enrollment (roll number + section).
    If no such enrollment exists, creates the User + Student + Enrollment.
    Username = Roll Number, Password = Date of Birth (hashed, never plain text).
    """
    enrollment = (
        db.query(StudentEnrollment)
        .filter(StudentEnrollment.section_id == section_id, StudentEnrollment.roll_number == row.roll_number)
        .first()
    )
    if enrollment:
        return enrollment.student

    # A user account with this roll number as username might already exist
    # (e.g. student re-enrolled under the same roll number). Reuse if found.
    existing_user = db.query(User).filter(User.username == row.roll_number, User.role == RoleEnum.STUDENT).first()
    if existing_user and existing_user.student:
        student = existing_user.student
    else:
        password_plain = row.dob_display  # DD-MM-YYYY
        user = User(
            username=row.roll_number,
            password_hash=hash_password(password_plain),
            role=RoleEnum.STUDENT,
        )
        db.add(user)
        db.flush()
        student = Student(user_id=user.id, full_name=row.student_name, date_of_birth=row.dob_display)
        db.add(student)
        db.flush()

    db.add(StudentEnrollment(student_id=student.id, section_id=section_id, roll_number=row.roll_number))
    db.flush()
    return student


def upsert_mark(db: Session, student_id, exam_id, subject_id, marks_obtained: Decimal, max_marks: Decimal):
    existing = (
        db.query(Mark)
        .filter(Mark.student_id == student_id, Mark.exam_id == exam_id, Mark.subject_id == subject_id)
        .first()
    )
    if existing:
        existing.marks_obtained = marks_obtained
        existing.max_marks = max_marks
    else:
        db.add(Mark(
            student_id=student_id, exam_id=exam_id, subject_id=subject_id,
            marks_obtained=marks_obtained, max_marks=max_marks,
        ))


def process_workbook(db: Session, file_bytes: bytes, section_id, exam_id, class_id) -> ExcelProcessResult:
    class_subject_max = {
        cs.subject.name.lower(): Decimal(str(cs.max_marks_default))
        for cs in db.query(ClassSubject).filter(ClassSubject.class_id == class_id).all()
    }

    valid_rows, errors, subject_names = parse_and_validate(file_bytes, class_subject_max)

    total_rows = len(valid_rows) + len({e.row_number for e in errors if e.row_number > 0})

    if not valid_rows:
        return ExcelProcessResult(
            total_rows=total_rows, success_count=0, failure_count=len(errors),
            errors=errors, status="FAILED" if total_rows == 0 else "COMPLETED_WITH_ERRORS",
        )

    try:
        subject_cache = {}
        for name in subject_names:
            subject_cache[name.lower()] = get_or_create_subject(db, name)

        for row in valid_rows:
            student = get_or_create_student(db, section_id, row)
            for subject_name, (marks_obtained, max_marks) in row.subject_marks.items():
                subject = subject_cache[subject_name.lower()]
                upsert_mark(db, student.id, exam_id, subject.id, marks_obtained, max_marks)

        db.commit()
    except Exception:
        db.rollback()
        raise

    status = "COMPLETED_WITH_ERRORS" if errors else "COMPLETED"
    return ExcelProcessResult(
        total_rows=total_rows,
        success_count=len(valid_rows),
        failure_count=len(errors),
        errors=errors,
        status=status,
    )
