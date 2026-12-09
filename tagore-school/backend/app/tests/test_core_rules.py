"""
Covers the mandatory business rules called out in the project spec:
- A student cannot access another student's marks.
- A teacher cannot upload marks for a class/section they aren't assigned to.
- Invalid Excel files / rows are rejected with clear errors, not silently dropped.
- Re-uploading a sheet for an existing student does not create a duplicate account.
- Marks greater than the maximum are rejected.
- Ranking (including ties) is computed correctly.
"""
import io
import uuid
from decimal import Decimal

import pandas as pd
import pytest

from app.models.user import User, Teacher, Student, RoleEnum
from app.models.academic import AcademicYear, SchoolClass, Section, Subject, ClassSubject, TeacherAssignment, StudentEnrollment
from app.core.security import hash_password
from app.services.excel_service import parse_and_validate, process_workbook
from app.services.ranking_service import compute_exam_rankings
from app.models.exam import Exam, Mark


def _seed_class_structure(db_session):
    year = AcademicYear(label="2026-2027", is_active=True)
    db_session.add(year)
    db_session.flush()
    school_class = SchoolClass(academic_year_id=year.id, name="10")
    db_session.add(school_class)
    db_session.flush()
    section = Section(class_id=school_class.id, name="A")
    db_session.add(section)
    db_session.flush()
    maths = Subject(name="Maths")
    science = Subject(name="Science")
    db_session.add_all([maths, science])
    db_session.flush()
    db_session.add(ClassSubject(class_id=school_class.id, subject_id=maths.id, max_marks_default=100))
    db_session.add(ClassSubject(class_id=school_class.id, subject_id=science.id, max_marks_default=100))
    db_session.commit()
    return year, school_class, section, maths, science


def _make_workbook_bytes(rows):
    df = pd.DataFrame(rows)
    buf = io.BytesIO()
    df.to_excel(buf, index=False)
    return buf.getvalue()


def _make_tagore_marklist_bytes():
    width = 22
    blank = [None] * width
    rows = [
        ["index", "Tagore Matric Hr. Sec. School, Deviyakurichi"] + [None] * (width - 2),
        [0, "Consolidated mark list for Unit Test - I (2026 - 2027)"] + [None] * (width - 2),
        [1, "CLASS : XI - E (BIO, CS)"] + [None] * (width - 2),
        [2, "S. No", "Admis No.", "X MARK", "COM", "H/D", "Name", "Tam", "Eng", "Phy", "Che",
         "Biology", None, "Mat", "Total", "Rank", None, None, None, None, None, None],
        [3, None, None, None, None, None, None, None, None, None, None, "Bot / CS", "Zoo"] + [None] * 9,
        [4, 1, None, 366, "SCA", "D", "AGALYA C", 71, 56, 70, 65, 38, 50, 40, 390, 30,
         "P", 390, "OK", "OTHER CBSE", 2017481127, "31.05.2011"],
        [5, 2, None, 498, "BC", "D", "SASHMITHA V (CS)", 90, 90, 100, 100, 100, "-", 100,
         580, 1, "P", 580, "OK", "TAGORE", 2017201796, "10.04.2011"],
        [6, "Total"] + [None] * (width - 2),
    ]
    assert all(len(row) == width for row in rows)
    buf = io.BytesIO()
    pd.DataFrame(rows).to_excel(buf, index=False, header=False)
    return buf.getvalue()


def test_tagore_multirow_marklist_imports_subjects_rolls_and_birth_dates():
    file_bytes = _make_tagore_marklist_bytes()
    class_max = {
        "tamil": Decimal("100"), "english": Decimal("100"), "physics": Decimal("100"),
        "chemistry": Decimal("100"), "botany": Decimal("50"), "zoology": Decimal("50"),
        "computer science": Decimal("100"), "mathematics": Decimal("100"),
    }

    valid_rows, errors, subjects = parse_and_validate(file_bytes, class_max)

    assert not errors
    assert len(valid_rows) == 2
    biology_student = next(row for row in valid_rows if row.student_name == "AGALYA C")
    cs_student = next(row for row in valid_rows if row.student_name.endswith("(CS)"))
    assert biology_student.roll_number == "1"
    assert biology_student.dob_display == "31-05-2011"
    assert biology_student.subject_marks["Botany"] == (Decimal("38"), Decimal("50"))
    assert biology_student.subject_marks["Zoology"] == (Decimal("50"), Decimal("50"))
    assert cs_student.subject_marks["Computer Science"] == (Decimal("100"), Decimal("100"))
    assert "Zoology" not in cs_student.subject_marks
    assert set(subjects) >= {"Botany", "Zoology", "Computer Science"}


def test_duplicate_school_serial_number_is_reported():
    file_bytes = _make_workbook_bytes([
        {"S. No": 1, "Name": "Asha", "Date of Birth": "15-08-2010", "Maths": 90},
        {"S. No": 1, "Name": "Duplicate", "Date of Birth": "15-08-2010", "Maths": 91},
    ])

    valid_rows, errors, _ = parse_and_validate(file_bytes, {"maths": Decimal("100")})

    assert len(valid_rows) == 1
    assert any("Duplicate Roll Number" in error.message for error in errors)


def test_marks_exceeding_max_are_rejected(db_session):
    _seed_class_structure(db_session)
    file_bytes = _make_workbook_bytes([
        {"Roll Number": "101", "Student Name": "Asha", "Date of Birth": "15-08-2010", "Maths": 150, "Science": 80},
    ])
    valid_rows, errors, _ = parse_and_validate(file_bytes, {"maths": Decimal("100"), "science": Decimal("100")})
    assert len(valid_rows) == 0
    assert any("cannot exceed" in e.message for e in errors)


def test_duplicate_roll_number_in_same_file_is_rejected(db_session):
    _seed_class_structure(db_session)
    file_bytes = _make_workbook_bytes([
        {"Roll Number": "101", "Student Name": "Asha", "Date of Birth": "15-08-2010", "Maths": 90, "Science": 80},
        {"Roll Number": "101", "Student Name": "Asha Duplicate", "Date of Birth": "15-08-2010", "Maths": 91, "Science": 81},
    ])
    valid_rows, errors, _ = parse_and_validate(file_bytes, {"maths": Decimal("100"), "science": Decimal("100")})
    assert len(valid_rows) == 1
    assert any("Duplicate Roll Number" in e.message for e in errors)


def test_missing_roll_number_is_reported_not_silently_dropped(db_session):
    _seed_class_structure(db_session)
    file_bytes = _make_workbook_bytes([
        {"Roll Number": None, "Student Name": "Ravi", "Date of Birth": "01-01-2011", "Maths": 70, "Science": 75},
    ])
    valid_rows, errors, _ = parse_and_validate(file_bytes, {"maths": Decimal("100"), "science": Decimal("100")})
    assert len(valid_rows) == 0
    assert len(errors) == 1
    assert "Roll Number is missing" in errors[0].message


def test_reupload_does_not_duplicate_student_account(db_session):
    year, school_class, section, maths, science = _seed_class_structure(db_session)

    file1 = _make_workbook_bytes([
        {"Roll Number": "202", "Student Name": "Kavya", "Date of Birth": "10-02-2010", "Maths": 88, "Science": 92},
    ])
    result1 = process_workbook(db_session, file1, section.id, _create_exam(db_session, section.id, "Unit Test 1"), school_class.id)
    assert result1.success_count == 1

    student_count_after_first = db_session.query(Student).count()

    file2 = _make_workbook_bytes([
        {"Roll Number": "202", "Student Name": "Kavya", "Date of Birth": "10-02-2010", "Maths": 95, "Science": 90},
    ])
    result2 = process_workbook(db_session, file2, section.id, _create_exam(db_session, section.id, "Unit Test 2"), school_class.id)
    assert result2.success_count == 1

    student_count_after_second = db_session.query(Student).count()
    assert student_count_after_first == student_count_after_second == 1


def _create_exam(db_session, section_id, name):
    exam = Exam(section_id=section_id, name=name)
    db_session.add(exam)
    db_session.flush()
    return exam.id


def test_ranking_handles_ties_with_standard_competition_ranking(db_session):
    year, school_class, section, maths, science = _seed_class_structure(db_session)
    exam = Exam(section_id=section.id, name="Quarterly")
    db_session.add(exam)
    db_session.flush()

    students = []
    for i, total in enumerate([180, 180, 150]):
        user = User(username=f"roll{i}", password_hash=hash_password("x"), role=RoleEnum.STUDENT)
        db_session.add(user)
        db_session.flush()
        student = Student(user_id=user.id, full_name=f"Student {i}", date_of_birth="01-01-2010")
        db_session.add(student)
        db_session.flush()
        db_session.add(Mark(student_id=student.id, exam_id=exam.id, subject_id=maths.id,
                             marks_obtained=Decimal(total / 2), max_marks=Decimal("100")))
        db_session.add(Mark(student_id=student.id, exam_id=exam.id, subject_id=science.id,
                             marks_obtained=Decimal(total / 2), max_marks=Decimal("100")))
        students.append(student)
    db_session.commit()

    rankings = compute_exam_rankings(db_session, exam.id)
    rank_by_student = {r.student_id: r.rank for r in rankings}

    assert rank_by_student[str(students[0].id)] == 1
    assert rank_by_student[str(students[1].id)] == 1
    assert rank_by_student[str(students[2].id)] == 3  # skips rank 2 after the tie


def test_student_cannot_access_another_students_marks(client, db_session):
    year, school_class, section, maths, science = _seed_class_structure(db_session)
    exam = Exam(section_id=section.id, name="Quarterly")
    db_session.add(exam)
    db_session.flush()

    def make_student(roll, dob):
        user = User(username=roll, password_hash=hash_password(dob), role=RoleEnum.STUDENT)
        db_session.add(user)
        db_session.flush()
        student = Student(user_id=user.id, full_name=f"Student {roll}", date_of_birth=dob)
        db_session.add(student)
        db_session.flush()
        db_session.add(StudentEnrollment(student_id=student.id, section_id=section.id, roll_number=roll))
        db_session.add(Mark(student_id=student.id, exam_id=exam.id, subject_id=maths.id,
                             marks_obtained=Decimal("90"), max_marks=Decimal("100")))
        db_session.commit()
        return user, student

    user_a, student_a = make_student("301", "01-01-2010")
    user_b, student_b = make_student("302", "02-02-2010")

    login = client.post("/api/v1/auth/login", json={"username": "301", "password": "01-01-2010"})
    assert login.status_code == 200
    token_a = login.json()["access_token"]

    # Student A can see their own exam detail.
    resp = client.get(f"/api/v1/students/me/exams/{exam.id}", headers={"Authorization": f"Bearer {token_a}"})
    assert resp.status_code == 200

    # There is no endpoint that accepts another student's ID at all - the API
    # is scoped entirely to "me". This test documents/enforces that contract:
    # no route exists to fetch marks by an arbitrary student_id.
    resp_other = client.get(f"/api/v1/students/{student_b.id}/exams/{exam.id}",
                             headers={"Authorization": f"Bearer {token_a}"})
    assert resp_other.status_code == 404


def test_teacher_cannot_upload_for_unauthorized_section(client, db_session):
    year, school_class, section, maths, science = _seed_class_structure(db_session)
    other_section = Section(class_id=school_class.id, name="B")
    db_session.add(other_section)
    db_session.flush()

    teacher_user = User(username="teacher1", password_hash=hash_password("pass123"), role=RoleEnum.TEACHER)
    db_session.add(teacher_user)
    db_session.flush()
    teacher = Teacher(user_id=teacher_user.id, full_name="Mrs. Kumar")
    db_session.add(teacher)
    db_session.flush()
    # Teacher is only assigned to `section` (10A), NOT `other_section` (10B).
    db_session.add(TeacherAssignment(teacher_id=teacher.id, section_id=section.id))
    db_session.commit()

    login = client.post("/api/v1/auth/login", json={"username": "teacher1", "password": "pass123"})
    token = login.json()["access_token"]

    file_bytes = _make_workbook_bytes([
        {"Roll Number": "401", "Student Name": "Test", "Date of Birth": "01-01-2010", "Maths": 80, "Science": 85},
    ])
    resp = client.post(
        "/api/v1/teacher/excel-upload",
        headers={"Authorization": f"Bearer {token}"},
        data={"section_id": str(other_section.id), "exam_name": "Unit Test 1"},
        files={"file": ("marks.xlsx", file_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert resp.status_code == 403
