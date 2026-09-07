import { useEffect, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { TrendingUp, TrendingDown, Activity } from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { Performance } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, trendColor } from '../../components/Common'
import MetricCard from '../../components/MetricCard'

export default function StudentPerformance() {
  const [perf, setPerf] = useState<Performance | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<Performance>('/students/me/performance')
      .then(setPerf)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load performance data.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />
  if (!perf) return null

  return (
    <div className="space-y-6">
      <PageHeader title="Performance Analysis" subtitle="How you're doing across subjects and over time." />

      <div className="grid sm:grid-cols-3 gap-4">
        <MetricCard label="Strongest subject" value={perf.strongest_subject ?? '—'} icon={TrendingUp} tone="leaf" />
        <MetricCard label="Needs improvement" value={perf.weakest_subject ?? '—'} icon={TrendingDown} tone="clay" />
        <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 font-semibold">Overall trend</div>
              <div className={`inline-block mt-2.5 pill ${trendColor(perf.trend_direction)}`}>
                {perf.trend_direction ?? 'STABLE'}
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
              <Activity size={18} strokeWidth={1.75} className="text-slate-600 dark:text-slate-300" />
            </div>
          </div>
        </div>
      </div>

      <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Percentage trend across examinations</h3>
          {perf.trend_points.length === 1 && (
            <span className="text-[11px] bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 px-2.5 py-1 rounded-full font-semibold">
              📊 More exams will build your trend line
            </span>
          )}
        </div>
        {perf.trend_points.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center space-y-2">
            <Activity size={32} className="text-slate-300 dark:text-slate-600" />
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">No exam data available yet</p>
            <p className="text-slate-400 dark:text-slate-500 text-xs">Your trend will appear once your teacher uploads exam marks.</p>
          </div>
        ) : perf.trend_points.length === 1 ? (
          // Single exam: show a beautiful score card instead of a lonely dot
          <div className="flex flex-col items-center justify-center py-8 space-y-4">
            <div className="text-6xl font-black text-indigo-500 dark:text-indigo-400">
              {perf.trend_points[0].percentage.toFixed(1)}%
            </div>
            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
              {perf.trend_points[0].exam_name}
            </div>
            <div className="w-full max-w-xs bg-slate-100 dark:bg-slate-800 rounded-full h-3 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{
                  width: `${Math.min(perf.trend_points[0].percentage, 100)}%`,
                  background: perf.trend_points[0].percentage >= 75 ? '#10B981' : perf.trend_points[0].percentage >= 50 ? '#F59E0B' : '#EF4444'
                }}
              />
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
              Upload more exams to see your performance trend over time
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={perf.trend_points} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="exam_name" tick={{ fontSize: 11, fill: '#94A3B8' }} interval={0} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={{
                  background: 'var(--card-bg, #1e293b)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  color: '#f1f5f9',
                  fontSize: '12px',
                }}
                formatter={(value: number) => [`${value}%`, 'Score']}
              />
              <Line
                type="monotone"
                dataKey="percentage"
                stroke="#6366F1"
                strokeWidth={3}
                dot={{ r: 6, fill: '#6366F1', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 8, fill: '#818CF8' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10">
        <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-4">Subject-wise average</h3>
        <div className="space-y-4">
          {Object.entries(perf.subject_averages).map(([subject, avg]) => {
            const barColor = avg >= 75 ? 'bg-emerald-500' : avg >= 50 ? 'bg-amber-500' : 'bg-rose-500'
            const textColor = avg >= 75 ? 'text-emerald-600 dark:text-emerald-400' : avg >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
            return (
              <div key={subject}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-semibold text-slate-900 dark:text-white">{subject}</span>
                  <span className={`font-bold ${textColor}`}>{avg}%</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200 dark:border-white/10">
                  <div className={`h-full ${barColor} rounded-full transition-all duration-700 ease-out`} style={{ width: `${Math.min(avg, 100)}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
