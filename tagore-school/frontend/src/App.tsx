import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ConfirmProvider } from './context/ConfirmContext'
import { ThemeProvider } from './context/ThemeContext'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardLayout from './layouts/DashboardLayout'
import Login from './pages/Login'

import StudentDashboard from './pages/student/StudentDashboard'
import StudentExams from './pages/student/StudentExams'
import StudentExamDetail from './pages/student/StudentExamDetail'
import StudentLeaderboard from './pages/student/StudentLeaderboard'
import StudentPerformance from './pages/student/StudentPerformance'
import StudentPrediction from './pages/student/StudentPrediction'

import TeacherDashboard from './pages/teacher/TeacherDashboard'
import TeacherUpload from './pages/teacher/TeacherUpload'
import TeacherUploadHistory from './pages/teacher/TeacherUploadHistory'
import TeacherClassAnalytics from './pages/teacher/TeacherClassAnalytics'

import AdminDashboard from './pages/admin/AdminDashboard'
import AdminAcademicSetup from './pages/admin/AdminAcademicSetup'
import AdminTeachers from './pages/admin/AdminTeachers'
import AdminStudents from './pages/admin/AdminStudents'

function HomeRedirect() {
  const { isAuthenticated, role } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <Navigate to={`/${role?.toLowerCase()}`} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <ConfirmProvider>
            <AuthProvider>
              <Routes>
                <Route path="/" element={<HomeRedirect />} />
                <Route path="/login" element={<Login />} />

                <Route element={<ProtectedRoute allow={['STUDENT']} />}>
                  <Route element={<DashboardLayout />}>
                    <Route path="/student" element={<StudentDashboard />} />
                    <Route path="/student/exams" element={<StudentExams />} />
                    <Route path="/student/exams/:examId" element={<StudentExamDetail />} />
                    <Route path="/student/leaderboard" element={<StudentLeaderboard />} />
                    <Route path="/student/performance" element={<StudentPerformance />} />
                    <Route path="/student/prediction" element={<StudentPrediction />} />
                  </Route>
                </Route>

                <Route element={<ProtectedRoute allow={['TEACHER']} />}>
                  <Route element={<DashboardLayout />}>
                    <Route path="/teacher" element={<TeacherDashboard />} />
                    <Route path="/teacher/upload" element={<TeacherUpload />} />
                    <Route path="/teacher/history" element={<TeacherUploadHistory />} />
                    <Route path="/teacher/analytics" element={<TeacherClassAnalytics />} />
                  </Route>
                </Route>

                <Route element={<ProtectedRoute allow={['ADMIN']} />}>
                  <Route element={<DashboardLayout />}>
                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/admin/academics" element={<AdminAcademicSetup />} />
                    <Route path="/admin/teachers" element={<AdminTeachers />} />
                    <Route path="/admin/students" element={<AdminStudents />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
