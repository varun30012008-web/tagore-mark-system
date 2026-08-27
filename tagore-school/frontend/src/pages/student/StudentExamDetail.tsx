import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ClipboardCheck, Percent, Trophy } from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { ExamDetail } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice } from '../../components/Common'
import MetricCard from '../../components/MetricCard'

export default function StudentExamDetail() {
  const { examId } = useParams()
  const [exam, setExam] = useState<ExamDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!examId) return
    api.get<ExamDetail>(`/students/me/exams/${examId}`)
      .then(setExam)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load exam details.'))
      .finally(() => setLoading(false))
  }, [examId])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />
  if (!exam) return null

  return (
    <div className="space-y-6">
      <Link
        to="/student/exams"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-primaryLight transition-colors font-medium"
      >
        <ArrowLeft size={14} strokeWidth={2} /> Back to exams
      </Link>

      <PageHeader title={exam.exam_name} subtitle={exam.exam_date ?? undefined} />

      <div className="grid sm:grid-cols-3 gap-4">
        <MetricCard label="Total marks" value={`${exam.total_obtained} / ${exam.total_max}`} icon={ClipboardCheck} tone="default" />
        <MetricCard label="Percentage" value={`${exam.percentage}%`} icon={Percent} tone="gold" />
        <MetricCard
          label="Rank"
          value={exam.rank ?? '—'}
          hint={exam.total_students ? `out of ${exam.total_students} students` : undefined}
          icon={Trophy}
          tone="leaf"
        />
      </div>

      <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-0 overflow-hidden shadow-sm dark:shadow-none">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-white/10 text-left">
              <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300">Subject</th>
              <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300 text-right">Marks Obtained</th>
              <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300 text-right">Max Marks</th>
              <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300 text-right">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {exam.subjects.map((s) => {
              const pct = Math.round((s.marks_obtained / s.max_marks) * 100)
              const pctColor = pct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : pct >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
              return (
                <tr key={s.subject_name} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">{s.subject_name}</td>
                  <td className="px-5 py-3.5 text-right font-bold text-slate-900 dark:text-white">{s.marks_obtained}</td>
                  <td className="px-5 py-3.5 text-right text-slate-500 dark:text-slate-400">{s.max_marks}</td>
                  <td className={`px-5 py-3.5 text-right font-bold ${pctColor}`}>{pct}%</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-white/10">
              <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white">Total</td>
              <td className="px-5 py-3.5 text-right font-black text-slate-900 dark:text-white">{exam.total_obtained}</td>
              <td className="px-5 py-3.5 text-right text-slate-500 dark:text-slate-400">{exam.total_max}</td>
              <td className="px-5 py-3.5 text-right font-black text-indigo-600 dark:text-primaryLight">{exam.percentage}%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
