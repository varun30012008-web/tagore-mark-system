# Database Schema Documentation

PostgreSQL, accessed via SQLAlchemy models in `backend/app/models/`.
All primary keys are UUIDs (never the Roll Number) so student identity is
stable across academic years, section changes, and roll-number reuse.

## Entity overview

```
users (id, username, password_hash, role, is_active)
  └─ 1:1 → teachers (id, user_id, full_name, email, ...)
  └─ 1:1 → students (id, user_id, full_name, date_of_birth, ...)

academic_years (id, label, is_active)
  └─ 1:N → classes (id, academic_year_id, name)
        └─ 1:N → sections (id, class_id, name)
              └─ 1:N → student_enrollments (id, student_id, section_id, roll_number, is_current)
              └─ 1:N → exams (id, section_id, name, exam_date)
                    └─ 1:N → marks (id, student_id, exam_id, subject_id, marks_obtained, max_marks)
        └─ N:M → subjects (via class_subjects, with per-class max_marks_default)

teachers
  └─ N:M → sections (via teacher_assignments, optionally scoped to one subject)

excel_uploads (id, teacher_id, section_id, exam_id, status, total_rows, success_count, failure_count)
  └─ 1:N → upload_errors (row_number, message)

predictions (student_id, predicted_min, predicted_max, confidence, trend, model_version)
audit_logs (actor_user_id, action, details JSONB)
refresh_tokens (user_id, jti, revoked, expires_at)
```

## Key constraints

- `student_enrollments`: `UNIQUE(section_id, roll_number)` — roll numbers are
  unique **within a section**, not globally, since they're commonly reused
  year to year.
- `exams`: `UNIQUE(section_id, name)` — the same free-text exam name can't be
  created twice for the same section, but different sections can have
  completely different, dynamically-named exams.
- `marks`: `UNIQUE(student_id, exam_id, subject_id)` — re-uploading a sheet
  updates existing marks instead of duplicating rows.
- `users.username` is globally unique. For students this is always the Roll
  Number **at the time of first import**; if a student changes section in a
  later year with a different roll number, their existing account and
  history are preserved (username does not change automatically — an admin
  can update it if needed).

## Why UUIDs, not Roll Number, as primary key

Roll numbers can be reused across academic years/sections and are picked by
the school, not guaranteed globally unique. Every table therefore references
students by their internal `students.id` (UUID). This is what allows a
student's full historical record (exams, marks, predictions) to survive
promotions to a new class/section/year without ever being overwritten.
