# Tagore Matric Higher Secondary School — Student Performance Management & Prediction System

A production-oriented web application for a State Board school (Classes 6–12)
to manage marks across unlimited, dynamically-named examinations, with
automatic student account creation, class rankings, a Top-5 leaderboard,
teacher analytics, and a foundation for AI/ML board-score prediction.

**Core flow:** A class teacher uploads an Excel sheet of marks for a chosen
class/section/exam → the system validates every row, creates student login
accounts automatically where needed (**username = Roll Number, password =
Date of Birth**), and matches existing students so accounts are never
duplicated across repeated uploads → students log in and see only their own
marks, rank, leaderboard position, and performance trends.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS + Recharts |
| Backend | Python + FastAPI + Pydantic + SQLAlchemy |
| Database | PostgreSQL |
| Excel processing | pandas + openpyxl |
| Auth | JWT (access + refresh) + Argon2 password hashing |
| AI/ML | NumPy/Scikit-learn-ready, modular heuristic predictor v1 |
| Deployment | Docker + Docker Compose |

---

## Project layout

```
tagore-school/
├── backend/                 FastAPI application
│   ├── app/
│   │   ├── api/v1/          auth, students, teacher, admin routers
│   │   ├── core/            config, security (hashing/JWT)
│   │   ├── database/        SQLAlchemy engine/session
│   │   ├── models/          ORM models
│   │   ├── schemas/         Pydantic request/response models
│   │   ├── services/        excel processing, ranking, analytics, prediction
│   │   ├── ml/               isolated prediction model
│   │   └── tests/           pytest suite (core business rules)
│   ├── alembic/              migration scaffold
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/                 React + TypeScript + Vite app
│   ├── src/
│   │   ├── pages/{student,teacher,admin}/
│   │   ├── components/, layouts/, context/, services/, types/
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── docs/                     architecture, schema, API, Excel template, security docs
├── sample-data/               sample_marks_upload_template.xlsx
├── docker-compose.yml
└── .env.example
```

---

## What's new in this version — interactivity, scalability, and security

Building on the core system, this version adds:

**More interactive UI**
- Toast notifications for every create/update/error action (no more static banners)
- Confirm dialogs before destructive actions (deactivating a teacher/student)
- **Drag-and-drop Excel upload with a live progress bar** — teachers can see the file actually uploading and then processing
- Skeleton loading placeholders instead of plain "Loading…" text
- Debounced live search + pagination on the student list and upload history
- A "Change password" flow available to every role, with a forced prompt after first login
- Real iconography throughout (`lucide-react`) — sidebar nav icons, metric-card icons, status icons on uploads, medal accents on the leaderboard's top 3, a confidence gauge on the prediction screen
- A dedicated mobile bottom navigation bar (was a cramped horizontal scroll before) and a proper user-identity footer in the sidebar

**More scalable backend**
- Paginated, searchable `/admin/students` and `/teacher/uploads` endpoints — stay fast with hundreds/thousands of records across multiple academic years, instead of loading everything at once
- Explicit database indexes on every foreign key that gets queried on every page load (marks by student/exam/subject, enrollments by section) — verified with a live 23-student pagination smoke test during development

**Harder to break into**
- **Per-account lockout**: 5 failed logins locks that specific account for 15 minutes, independent of IP address, on top of existing IP-based rate limiting
- **Refresh tokens are now single-use and rotate** on every refresh call — a leaked refresh token stops working the moment the legitimate client refreshes
- **Self-service password change**, requiring the current password, which immediately revokes all other active sessions on that account
- Standard security response headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, HSTS in production)

All of this was verified against a **live PostgreSQL instance** during development, not just read for syntax: the full pytest suite (11 tests, including new lockout/rotation/password-change tests) passes end to end, and pagination/search were smoke-tested with real seeded data.

---

## Quick start (Docker — recommended)

1. Copy environment files:
   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
2. **Edit `backend/.env` and `.env`**: set real values for
   `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, and `DEFAULT_ADMIN_PASSWORD`.
   Never use the placeholder values in production.
3. Start everything:
   ```bash
   docker compose up --build
   ```
4. Services:
   - Backend API: http://localhost:8000 (interactive docs at `/docs`)
   - Frontend: http://localhost:5173
   - PostgreSQL: `localhost:5432`

On first boot, the backend automatically creates the database tables and a
default **Admin** account using `DEFAULT_ADMIN_USERNAME` /
`DEFAULT_ADMIN_PASSWORD` from `backend/.env`. **Log in and change this
account's password immediately in a real deployment.**

---

## Manual (non-Docker) setup

### Backend
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # edit DATABASE_URL to point at your local Postgres
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Database migrations
The app calls `Base.metadata.create_all()` on startup for simple first-run
setup. For ongoing schema changes in a real deployment, use Alembic instead:
```bash
cd backend
alembic revision --autogenerate -m "describe your change"
alembic upgrade head
```

---

## Using the system end-to-end

1. **Admin** logs in with the bootstrapped default account and sets up:
   academic year → classes → sections → subjects (linking subjects to
   classes with a max-marks default) → teacher accounts → teacher
   assignments to sections.
2. **Teacher** logs in, goes to *Upload Marks*, selects their assigned
   class/section, types an exam name (any name — "Unit Test 3", "Model
   Exam", whatever the school calls it that term), optionally sets a date,
   and uploads an Excel file matching the template in
   `docs/excel_template.md` / `sample-data/sample_marks_upload_template.xlsx`.
3. The system validates the file, creates student accounts for any new
   roll numbers (**username = roll number, password = DOB**), reuses
   existing accounts for returning students, and reports a row-by-row
   error summary for anything invalid.
4. **Students** log in with their roll number and date of birth (format
   `DD-MM-YYYY`) to see their dashboard, subject-wise marks, rank,
   class leaderboard, performance trends, and (once they have a few
   exams on record) an estimated board-score prediction range.

---

## Testing

```bash
docker compose up -d postgres
cd backend
TEST_DATABASE_URL=postgresql+psycopg2://tagore_admin:change_this_password@localhost:5432/tagore_school_test \
  pytest -v
```

The suite covers the mandatory rules from the spec: a student can never
reach another student's marks, a teacher is blocked from uploading to an
unassigned section, invalid Excel rows are reported (not dropped), marks
above the maximum are rejected, re-uploads never duplicate a student
account, and ranking (including tie handling) is computed correctly.

---

## Further documentation

- [`docs/architecture.md`](docs/architecture.md) — system design & data flow
- [`docs/database_schema.md`](docs/database_schema.md) — entity relationships & key constraints
- [`docs/api_reference.md`](docs/api_reference.md) — endpoint summary (full interactive docs at `/docs`)
- [`docs/excel_template.md`](docs/excel_template.md) — upload template & validation rules
- [`docs/security.md`](docs/security.md) — auth, RBAC, and hardening notes

---

## Known scope notes for this v1

This is a complete, working core system, delivered as source you can run,
extend, and deploy. A few things are intentionally simple starting points
rather than fully built out, so you know where to invest next:

- **AI/ML prediction** ships as a transparent heuristic (linear trend +
  confidence band over internal exam history), architected so a proper
  trained model can be swapped in later via the same interface
  (`app/ml/predictor.py`) without touching the rest of the app.
- **Database migrations** use `create_all` for first-run simplicity; the
  Alembic scaffold is in place for you to generate versioned migrations as
  the schema evolves.
- **PWA conversion** (offline support, installable manifest) is not yet
  wired up, but the frontend is a standard Vite app, which is a
  straightforward base to add `vite-plugin-pwa` to later.
- The admin UI covers the core setup workflows (years/classes/sections/
  subjects/teachers/students/assignments); some advanced admin conveniences
  (bulk CSV import of teachers, in-app password reset flows) are natural
  next additions on top of the existing API.
