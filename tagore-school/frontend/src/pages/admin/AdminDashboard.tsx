import { useEffect, useState } from 'react'
import { Users, UserSquare2, GraduationCap, Layers, FileSpreadsheet, FileCheck2, FileX2 } from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { AdminDashboard as AdminDashboardType } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'
import MetricCard from '../../components/MetricCard'

function statusIcon(status: string) {
  if (status === 'COMPLETED') return { Icon: FileCheck2, tone: 'text-emerald-600 dark:text-emerald-400' }
  if (status === 'FAILED') return { Icon: FileX2, tone: 'text-rose-600 dark:text-rose-400' }
  return { Icon: FileSpreadsheet, tone: 'text-amber-600 dark:text-amber-400' }
}

export default function AdminDashboard() {
  const [data, setData] = useState<AdminDashboardType | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<AdminDashboardType>('/admin/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />
  if (!data) return null

  const stats = [
    { label: 'Students', value: data.total_students, icon: Users, tone: 'gold' as const },
    { label: 'Teachers', value: data.total_teachers, icon: UserSquare2, tone: 'default' as const },
    { label: 'Classes', value: data.total_classes, icon: GraduationCap, tone: 'default' as const },
    { label: 'Sections', value: data.total_sections, icon: Layers, tone: 'default' as const },
    { label: 'Examinations', value: data.total_exams, icon: FileSpreadsheet, tone: 'leaf' as const },
  ]

  return (
    <div>
      <PageHeader title="School Overview" subtitle="Tagore Matric Higher Secondary School — system-wide snapshot." />

      <div className="grid sm:grid-cols-3 md:grid-cols-5 gap-4 mb-8">
        {stats.map((s) => (
          <MetricCard key={s.label} label={s.label} value={s.value} icon={s.icon} tone={s.tone} />
        ))}
      </div>

      <h2 className="text-lg font-display font-semibold mb-3">Recent uploads (all classes)</h2>
      {data.recent_uploads.length === 0 ? (
        <EmptyState message="No uploads yet." />
      ) : (
        <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-0 overflow-hidden">
          {data.recent_uploads.map((u, i) => {
            const { Icon, tone } = statusIcon(u.status)
            return (
              <div key={i} className="flex items-center gap-3 px-5 py-3 border-b last:border-0 border-slate-100 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                <Icon size={16} strokeWidth={1.75} className={tone} />
                <div className="text-sm flex-1 text-slate-900 dark:text-white font-medium">{u.filename}</div>
                <span className="pill text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10">{u.status.replace(/_/g, ' ')}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
