import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, Trophy, ChevronRight } from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { ExamSummary } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'

export default function StudentExams() {
  const [exams, setExams] = useState<ExamSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<ExamSummary[]>('/students/me/exams')
      .then(setExams)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load exams.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />

  return (
    <div className="space-y-6">
      <PageHeader title="My Examinations" subtitle="Tap an examination to see your subject-wise marks." />
      {exams.length === 0 ? (
        <EmptyState message="No examinations recorded yet." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {exams.map((e) => {
            const pct = Number(e.percentage)
            const scoreColor = pct >= 75 ? 'text-emerald-600 dark:text-emerald-400' : pct >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
            const barColor = pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'
            return (
              <Link
                key={e.exam_id}
                to={`/student/exams/${e.exam_id}`}
                className="group card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 hover:border-indigo-400 dark:hover:border-primary/50 hover:shadow-md dark:hover:shadow-glow hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0 pr-3">
                    <div className="font-display font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-primaryLight transition-colors truncate">
                      {e.exam_name}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <Calendar size={12} />
                      {e.exam_date ?? 'Date not recorded'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs font-bold text-amber-700 dark:text-amber-400 flex-shrink-0">
                    <Trophy size={12} />
                    Rank {e.rank ?? '—'}
                  </div>
                </div>

                <div className="flex items-end justify-between mb-2">
                  <div className={`text-3xl font-display font-black tabular-nums ${scoreColor}`}>
                    {e.percentage}%
                  </div>
                  <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-slate-900 dark:text-white">{e.total_obtained}</span>
                    <span> / {e.total_max} marks</span>
                  </div>
                </div>

                <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full ${barColor} rounded-full`} style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>

                <div className="flex justify-end mt-2">
                  <span className="text-[11px] text-indigo-600 dark:text-primaryLight font-semibold flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    View details <ChevronRight size={12} />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
