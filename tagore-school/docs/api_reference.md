# API Reference

Base path: `/api/v1`. Full interactive docs (Swagger UI) are auto-generated
by FastAPI at `http://localhost:8000/docs` once the backend is running.

## Authentication
| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Login for all roles. Body: `{username, password}` → access + refresh tokens |
| POST | `/auth/refresh` | Public (valid refresh token) | Exchange a refresh token for a new access token |
| POST | `/auth/logout` | Public (valid refresh token) | Revokes the refresh token |

## Student Portal (`/students/me/...`)
| Method | Path | Description |
|---|---|---|
| GET | `/students/me` | Profile: name, roll number, class, section, academic year |
| GET | `/students/me/exams` | All exams with totals, percentage, rank |
| GET | `/students/me/exams/{exam_id}` | Subject-wise detail for one exam |
| GET | `/students/me/rank?exam_id=` | Rank for a specific exam |
| GET | `/students/me/leaderboard?exam_id=` | Top 5 in own class/section for that exam |
| GET | `/students/me/performance` | Strongest/weakest subject, trend, subject averages |
| GET | `/students/me/prediction` | Estimated board score range (heuristic model) |

## Teacher Portal (`/teacher/...`)
| Method | Path | Description |
|---|---|---|
| GET | `/teacher/classes` | Sections this teacher is assigned to |
| GET | `/teacher/dashboard` | Summary stats + recent uploads |
| POST | `/teacher/excel-upload` | Multipart form: `section_id`, `exam_name`, `exam_date?`, `file` |
| GET | `/teacher/uploads` | This teacher's upload history |
| GET | `/teacher/exams?section_id=` | Exams created for a given section |
| GET | `/teacher/class-analytics?section_id=&exam_id=` | Class averages, top performers, students needing support |

## Admin Portal (`/admin/...`)
| Method | Path | Description |
|---|---|---|
| GET | `/admin/dashboard` | School-wide counts + recent uploads |
| POST/GET | `/admin/academic-years` | Manage academic years |
| POST/GET | `/admin/classes` | Manage classes (grade levels) |
| POST/GET | `/admin/sections` | Manage sections |
| POST/GET | `/admin/subjects` | Manage the subject catalog |
| POST | `/admin/class-subjects` | Link a subject to a class with a max-marks default |
| POST/GET | `/admin/teachers` | Create / list teacher accounts |
| POST | `/admin/teacher-assignments` | Assign a teacher to a section |
| PATCH | `/admin/teachers/{id}/status?is_active=` | Activate/deactivate a teacher |
| POST/GET | `/admin/students` | Manually add / list students (bulk creation happens via Excel upload) |
| PATCH | `/admin/students/{id}/status?is_active=` | Activate/deactivate a student |
| GET | `/admin/uploads` | All Excel uploads, school-wide |
| GET | `/admin/audit-logs` | Recent privileged actions |

All non-auth endpoints require `Authorization: Bearer <access_token>` and
enforce role + ownership checks server-side (see `docs/security.md`).
