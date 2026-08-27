# Excel Upload Template

A ready-to-use example is provided at
`sample-data/sample_marks_upload_template.xlsx`.

## Required columns (header names, case-insensitive)

| Column          | Required | Notes                                              |
|-----------------|----------|-----------------------------------------------------|
| Roll Number     | Yes      | Must be unique within the file                      |
| Student Name    | Yes      | Full name                                            |
| Date of Birth   | Yes      | `DD-MM-YYYY` (also accepts `DD/MM/YYYY`, `YYYY-MM-DD`) — becomes the student's login password |
| *(any other column)* | — | Treated as a subject mark column, e.g. `Maths`, `Science` |

You can include **any number of subject columns**, and the set of subjects
can differ from class to class — nothing is hardcoded.

## Example

| Roll Number | Student Name | Date of Birth | Tamil | English | Maths | Science | Social Science |
|---|---|---|---|---|---|---|---|
| 10245 | Arun Kumar | 15-08-2010 | 88 | 91 | 95 | 89 | 90 |
| 10246 | Divya Sri | 22-11-2010 | 92 | 85 | 78 | 88 | 91 |

## Maximum marks

By default, each subject is assumed to be out of 100. To set a different
maximum for a class (e.g. a subject scored out of 50), an admin links the
subject to the class via `POST /admin/class-subjects` with
`max_marks_default`. The uploader then validates against that configured
maximum and rejects any mark that exceeds it.

## What happens on upload

1. The teacher selects their class/section, types (or re-uses) an exam name,
   optionally sets the exam date, and picks the file.
2. The file is validated: extension, size (≤5MB by default), required
   columns, and every row (missing/invalid roll number, name, DOB, marks
   out of range, duplicate roll numbers within the file).
3. Rows that pass validation are imported inside a single database
   transaction: new students get a login account created automatically
   (**username = Roll Number, password = Date of Birth**); students who
   already have an enrollment in that section are matched and simply get
   their new marks attached — no duplicate accounts are ever created.
4. A summary is returned: total rows, successes, failures, and a precise
   `Row N: <message>` for every problem row. Nothing is silently dropped.
5. Re-uploading the same sheet later (e.g. to correct a mistake) **updates**
   the existing marks for that student/exam/subject rather than duplicating
   them.
