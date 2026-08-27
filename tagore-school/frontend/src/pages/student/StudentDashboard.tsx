import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BookOpenCheck, Award, TrendingUp, ChevronRight, Trophy,
  Crown, Sparkles, GraduationCap, ArrowRight, Star
} from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { StudentProfile, ExamSummary, SubjectTopper } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'
import MetricCard from '../../components/MetricCard'

const SUBJECT_ICONS: Record<string, string> = {
  mathematics: '📐',
  maths: '📐',
  science: '🔬',
  'social science': '🌍',
  social: '🌍',
  english: '📖',
  tamil: '✍️',
  physics: '⚡',
  chemistry: '🧪',
  biology: '🧬',
  'botany / computer science': '💻',
}

export default function StudentDashboard() {
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [exams, setExams] = useState<ExamSummary[]>([])
  const [subjectToppers, setSubjectToppers] = useState<SubjectTopper[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api.get<StudentProfile>('/students/me'),
      api.get<ExamSummary[]>('/students/me/exams'),
    ])
      .then(([p, e]) => {
        setProfile(p)
        setExams(e)
        if (e.length > 0) {
          const latestExam = e[e.length - 1]
          api.get<SubjectTopper[]>(`/students/me/subject-toppers?exam_id=${latestExam.exam_id}`)
            .then(setSubjectToppers)
            .catch(() => {})
        }
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />
  if (!profile) return null

  const latest = exams[exams.length - 1]
  const best = exams.reduce<ExamSummary | null>((acc, e) => (!acc || e.percentage > acc.percentage ? e : acc), null)

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title={`Welcome, ${profile.full_name.split(' ')[0]} 👋`}
        subtitle={`Roll No. ${profile.roll_number} · Class ${profile.class_name} Section ${profile.section_name} · Academic Year ${profile.academic_year}`}
      />

      {/* Hero Metric Cards */}
      <div className="grid sm:grid-cols-3 gap-5">
        <MetricCard
          label="Assessments Recorded"
          value={exams.length}
          icon={BookOpenCheck}
          tone="default"
          hint="Completed exams"
        />
        <MetricCard
          label="Latest Examination"
          value={latest ? `${latest.percentage}%` : '—'}
          hint={latest ? `${latest.exam_name} · Rank #${latest.rank ?? '—'}` : undefined}
          icon={TrendingUp}
          tone="gold"
        />
        <MetricCard
          label="Peak Performance"
          value={best ? `${best.percentage}%` : '—'}
          hint={best ? best.exam_name : undefined}
          icon={Award}
          tone="leaf"
        />
      </div>

      {/* Subject Champions Showcase (Latest Exam) */}
      {subjectToppers.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
                <Crown size={18} />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Subject Champions ({latest?.exam_name})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Top scoring students in each subject for the latest test</p>
              </div>
            </div>
            <Link
              to="/student/leaderboard"
              className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-primaryLight hover:underline"
            >
              <span>View 3D Podium</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {subjectToppers.map((topper, idx) => (
              <motion.div
                key={topper.subject_name}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={`card relative overflow-hidden group hover:border-amber-400/50 p-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none ${
                  topper.is_me ? 'ring-2 ring-amber-400 bg-amber-50/50 dark:bg-amber-500/5' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl">{SUBJECT_ICONS[topper.subject_name.toLowerCase()] || '📚'}</span>
                  {topper.is_me ? (
                    <span className="pill pill-success text-[10px] font-bold">You 🥇</span>
                  ) : (
                    <span className="pill pill-warning text-[10px] font-bold">Topper</span>
                  )}
                </div>

                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {topper.subject_name}
                </div>
                <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate mt-1">
                  {topper.student_name}
                </div>

                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-200 dark:border-white/10 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">Roll: {topper.roll_number}</span>
                  <span className="font-display font-bold text-emerald-600 dark:text-emerald-400">
                    {topper.marks_obtained}/{topper.max_marks}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* All Assessments List */}
      <div className="space-y-4">
        <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <GraduationCap size={20} className="text-indigo-600 dark:text-primaryLight" />
          <span>Examination History &amp; Report Cards</span>
        </h3>

        {exams.length === 0 ? (
          <EmptyState message="No examination results have been uploaded for you yet. Check back after your next test." />
        ) : (
          <div className="card divide-y divide-slate-200 dark:divide-white/10 p-0 overflow-hidden bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
            {exams.map((e) => (
              <Link
                key={e.exam_id}
                to={`/student/exams/${e.exam_id}`}
                className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-primaryLight transition-colors">
                    {e.exam_name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    {e.exam_date ?? 'Assessment Date Recorded'}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      {e.percentage}%
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                      Rank #{e.rank ?? '—'}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 group-hover:text-white group-hover:bg-indigo-600 transition-all">
                    <ChevronRight size={16} strokeWidth={2.5} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

