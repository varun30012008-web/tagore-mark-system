# Security Documentation

## Authentication

- All three roles (Admin, Teacher, Student) authenticate through the same
  `POST /api/v1/auth/login` endpoint, differentiated by `role` in the JWT.
- Passwords are hashed with **Argon2** (`argon2-cffi`) — never stored or
  logged in plain text, including the student's DOB-derived password.
- JWT **access tokens** are short-lived (default 30 min). **Refresh tokens**
  are longer-lived (default 7 days), tracked in the `refresh_tokens` table
  so they can be revoked server-side on logout.
- **Refresh token rotation**: every call to `/auth/refresh` immediately
  revokes the refresh token used and issues a brand-new one. Refresh tokens
  are therefore single-use — if one is ever intercepted, replaying it after
  the legitimate client has already refreshed will fail.
- **Brute-force protection, two layers**:
  - IP-based rate limiting (10 login attempts/minute) via `slowapi`.
  - **Per-account lockout**: after 5 consecutive failed attempts on one
    username, that account is locked for 15 minutes regardless of which IP
    is attempting — this stops distributed guessing against one student's
    account specifically. Successful login resets the counter.
- **Self-service password change** (`POST /api/v1/account/change-password`,
  available to every role) requires the current password and revokes all of
  that user's other active sessions on success, so a compromised/shared
  device can be immediately locked out of everywhere else.

## Authorization (RBAC), enforced server-side

- Every protected endpoint depends on `require_student` / `require_teacher`
  / `require_admin` (see `app/api/v1/deps.py`), which validate the JWT and
  the user's role — **the frontend's routing guard is a UX convenience, not
  a security boundary.**
- **Students**: every student endpoint is scoped to `/students/me/...` —
  there is no route that accepts an arbitrary student ID, so it is
  structurally impossible for a student to request another student's data.
  The leaderboard only ever returns name / roll number / total / percentage
  / rank for the top 5 in the *caller's own* class and section.
- **Teachers**: `TeacherAssignment` rows define exactly which sections a
  teacher may act on. Every teacher endpoint that reads or writes
  section-scoped data (`excel-upload`, `class-analytics`, `exams`) calls
  `_assert_section_access()` and returns `403 Forbidden` if the section
  isn't assigned to that teacher — even if they know its ID.
- **Admins** have broad access by design but every privileged action
  (creating teachers/students, assignments, status toggles) is written to
  `audit_logs` with the acting user, action, and details.

## Input & file validation

- Excel uploads are checked for extension (`.xlsx`/`.xls`), size (default
  5MB cap), required columns, and per-row data validity before anything
  touches the database.
- All numeric marks are parsed defensively (`Decimal`, never `eval`/`exec`)
  and bounds-checked against the configured maximum for that subject.
- Pydantic schemas validate every request body's shape and types before it
  reaches business logic.

## Transport & configuration

- CORS is restricted to an explicit allow-list (`CORS_ORIGINS`), not `*`.
- All secrets (DB credentials, JWT secret, default admin password) are read
  from environment variables / `.env` files, never hardcoded. `.env.example`
  files are provided; `.env` itself is git-ignored.
- Centralized exception handling returns generic `500` messages to clients
  while logging full details server-side, avoiding leaking stack traces.

## Operational recommendations for deployment

- Change `JWT_SECRET_KEY`, `DEFAULT_ADMIN_PASSWORD`, and DB credentials
  before going live — the defaults in `.env.example` are placeholders only.
- Put the app behind HTTPS (e.g. via a reverse proxy/load balancer); the
  application itself does not terminate TLS.
- Rotate the default admin password immediately after first login.
- Review `audit_logs` periodically for unexpected admin/teacher actions.
