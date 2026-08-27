# Architecture Overview

## High-level flow

```
Teacher browser (React)
      │  multipart upload: section, exam name, file
      ▼
FastAPI /teacher/excel-upload
      │
      ├─ 1. Auth + RBAC: confirm teacher is assigned to this section
      ├─ 2. Validate file metadata (type, size)
      ├─ 3. excel_service.parse_and_validate()
      │       → reads workbook with pandas, validates every row,
      │         returns (valid_rows, row_errors)
      ├─ 4. excel_service.process_workbook()  [single DB transaction]
      │       → get_or_create_subject() for each discovered subject column
      │       → for each valid row:
      │            get_or_create_student()  (matches existing enrollment,
      │                                       else creates User+Student+Enrollment)
      │            upsert_mark()            (insert or update, never duplicate)
      │       → commit
      ├─ 5. Persist ExcelUpload + UploadError rows, AuditLog entry
      └─ 6. Return {status, total_rows, success_count, failure_count, errors[]}

Student browser (React)
      │  GET /students/me/*  (JWT scoped to "me" only)
      ▼
FastAPI → ranking_service / analytics_service / prediction_service
      → reads Marks scoped to (student, exam) or (student, section)
      → never exposes another student's subject-level detail
```

## Backend layers (`backend/app/`)

```
api/v1/       route handlers only — parse request, call services, shape response
services/     business logic (excel processing, ranking, analytics, prediction)
models/       SQLAlchemy ORM models (the single source of truth for schema)
schemas/      Pydantic request/response contracts
core/         config, security (hashing, JWT)
ml/           isolated prediction model, swappable without touching the API
database/     engine/session setup
```

Route handlers stay thin: authentication, authorization, and light request
shaping only. Anything with actual logic (matching a student, computing a
rank, validating a spreadsheet) lives in `services/`, independently testable
without spinning up HTTP.

## Frontend layers (`frontend/src/`)

```
pages/{student,teacher,admin}/   one screen each, calls services/api.ts
components/                      shared UI (ProtectedRoute, Common.tsx)
layouts/                         DashboardLayout (role-aware sidebar)
context/AuthContext.tsx          token storage + login/logout
services/api.ts                  fetch wrapper with automatic access-token refresh
types/                           shared TypeScript interfaces mirroring the API schemas
```

## Why the AI/ML module is isolated

`services/prediction_service.py` calls `ml/predictor.py`'s `HeuristicPredictor`
through a single `predict(history) -> PredictionResult` interface. If this
module is removed or throws, only `/students/me/prediction` is affected —
marks, ranking, leaderboard, and analytics all keep working. A future,
better model (e.g. one trained on multiple years of board-result outcomes)
can be dropped in by implementing the same interface.

## Scaling notes

- Ranking and analytics queries are aggregate SQL (`GROUP BY`, `SUM`, `AVG`)
  over indexed foreign keys, not per-row Python loops, so they stay fast as
  enrollment grows well past 35-40 students/section.
- `StudentEnrollment` rows are additive per academic year — promoting a
  class to the next grade never overwrites history, and old rankings/
  leaderboards for prior years remain queryable.
