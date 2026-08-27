import { useEffect, useState } from 'react'
import { Layers, FileSpreadsheet, FileCheck2, FileX2 } from 'lucide-react'
import { api, ApiError } from '../../services/api'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'
import MetricCard from '../../components/MetricCard'

interface TeacherDashboardData {
  teacher_name: string
  assigned_section_count: number
  total_exams_created: number
  recent_uploads: { filename: string; status: string; created_at: string }[]
}

function statusIcon(status: string) {
  if (status === 'COMPLETED') return { Icon: FileCheck2, tone: 'text-emerald-600 dark:text-emerald-400' }
  if (status === 'FAILED') return { Icon: FileX2, tone: 'text-rose-600 dark:text-rose-400' }
  return { Icon: FileSpreadsheet, tone: 'text-amber-600 dark:text-amber-400' }
}

export default function TeacherDashboard() {
  const [data, setData] = useState<TeacherDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<TeacherDashboardData>('/teacher/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />
  if (!data) return null

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader title={`Welcome, ${data.teacher_name}`} subtitle="Here's a snapshot of your assigned classes and recent academic assessments." />

      <div className="grid sm:grid-cols-2 gap-5 mb-8">
        <MetricCard label="Assigned sections" value={data.assigned_section_count} icon={Layers} tone="default" hint="Active classrooms" />
        <MetricCard label="Examinations created" value={data.total_exams_created} icon={FileSpreadsheet} tone="gold" hint="Conducted exams" />
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span>Recent Uploads &amp; Assessments</span>
        </h2>
        {data.recent_uploads.length === 0 ? (
          <EmptyState message='No uploads yet. Head to "Upload Marks" to get started.' />
        ) : (
          <div className="card p-0 overflow-hidden bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
            {data.recent_uploads.map((u, i) => {
              const { Icon } = statusIcon(u.status)
              return (
                <div key={i} className="flex items-center gap-3.5 px-6 py-4 border-b last:border-0 border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    u.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                    u.status === 'FAILED' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                    'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  }`}>
                    <Icon size={18} strokeWidth={2} />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex-1">{u.filename}</div>
                  <span className={`pill text-xs font-bold ${
                    u.status === 'COMPLETED' ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30' :
                    u.status === 'FAILED' ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30' :
                    'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30'
                  }`}>
                    {u.status.replace(/_/g, ' ')}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
