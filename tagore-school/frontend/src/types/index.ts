export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT'

export interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  role: Role | null
}

export interface StudentProfile {
  student_id: string
  full_name: string
  roll_number: string
  class_name: string
  section_name: string
  academic_year: string
}

export interface ExamSummary {
  exam_id: string
  exam_name: string
  exam_date: string | null
  total_obtained: number
  total_max: number
  percentage: number
  rank: number | null
}

export interface SubjectMark {
  subject_name: string
  marks_obtained: number
  max_marks: number
}

export interface ExamDetail {
  exam_id: string
  exam_name: string
  exam_date: string | null
  subjects: SubjectMark[]
  total_obtained: number
  total_max: number
  percentage: number
  rank: number | null
  total_students: number | null
}

export interface LeaderboardEntry {
  rank: number
  full_name: string
  roll_number: string
  total_obtained: number
  percentage: number
  is_me: boolean
}

export interface PerformanceTrendPoint {
  exam_name: string
  exam_date: string | null
  percentage: number
}

export interface Performance {
  strongest_subject: string | null
  weakest_subject: string | null
  highest_mark_subject: string | null
  highest_mark_value: number | null
  trend_direction: string | null
  trend_points: PerformanceTrendPoint[]
  subject_averages: Record<string, number>
}

export interface Prediction {
  predicted_min: number | null
  predicted_max: number | null
  predicted_max_total: number | null
  projected_score: number | null
  confidence: string | null
  trend: string | null
  class_name: string | null
  insights: string[]
  disclaimer: string
}

export interface AssignedSection {
  section_id: string
  class_name: string
  section_name: string
  academic_year: string
  student_count: number
}

export interface UploadErrorItem {
  row_number: number
  message: string
}

export interface ExcelUploadResult {
  upload_id: string
  status: string
  total_rows: number
  success_count: number
  failure_count: number
  errors: UploadErrorItem[]
}

export interface UploadHistoryItem {
  upload_id: string
  original_filename: string
  status: string
  section_label: string | null
  exam_name: string | null
  total_rows: number
  success_count: number
  failure_count: number
  created_at: string
}

export interface SubjectTopper {
  subject_name: string
  student_name: string
  roll_number: string
  marks_obtained: number
  max_marks: number
  percentage: number
  is_me?: boolean
}

export interface SubjectRankEntry {
  rank: number
  student_name: string
  roll_number: string
  marks_obtained: number
  max_marks: number
  percentage: number
}

export interface ClassAnalytics {
  exam_name: string
  total_students: number
  students_with_marks: number
  class_average_percentage: number
  highest_percentage: number
  lowest_percentage: number
  subject_averages: Record<string, number>
  top_performers: { full_name: string; percentage: number; rank: number }[]
  students_needing_support: { full_name: string; percentage: number }[]
  subject_toppers: SubjectTopper[]
  subject_rankings?: Record<string, SubjectRankEntry[]>
}

export interface AcademicYear {
  id: string
  label: string
  is_active: boolean
}

export interface SchoolClass {
  id: string
  name: string
  academic_year_id: string
}

export interface Section {
  id: string
  name: string
  class_id: string
}

export interface Subject {
  id: string
  name: string
  code: string | null
}

export interface Teacher {
  id: string
  username: string
  full_name: string
  email: string | null
  is_active: boolean
}

export interface StudentRow {
  id: string
  full_name: string
  roll_number: string
  username: string
  is_active: boolean
}

export interface AdminDashboard {
  total_students: number
  total_teachers: number
  total_classes: number
  total_sections: number
  total_exams: number
  recent_uploads: { filename: string; status: string; created_at: string }[]
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}
