import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import {
  Percent, ArrowUp, ArrowDown, Users2, Trophy, Award,
  Sparkles, BookOpen, AlertCircle, CheckCircle2, Crown,
  TrendingUp, GraduationCap, Flame, BarChart3
} from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { AssignedSection, ClassAnalytics } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'
import MetricCard from '../../components/MetricCard'
import { useTheme } from '../../context/ThemeContext'

interface ExamOption { exam_id: string; exam_name: string }

// Vibrant subject color palettei
const SUBJECT_COLORS = [
  { gradient: 'url(#gradIndigo)', solid: '#6366F1', glow: 'rgba(99, 102, 241, 0.4)' },
  { gradient: 'url(#gradEmerald)', solid: '#10B981', glow: 'rgba(16, 185, 129, 0.4)' },
  { gradient: 'url(#gradAmber)', solid: '#F59E0B', glow: 'rgba(245, 158, 11, 0.4)' },
  { gradient: 'url(#gradRose)', solid: '#F43F5E', glow: 'rgba(244, 63, 94, 0.4)' },
  { gradient: 'url(#gradCyan)', solid: '#06B6D4', glow: 'rgba(6, 182, 212, 0.4)' },
  { gradient: 'url(#gradViolet)', solid: '#8B5CF6', glow: 'rgba(139, 92, 246, 0.4)' },
]

const SUBJECT_ICONS: Record<string, string> = {
  mathematics: '📐',
  maths: '📐',
  science: '🔬',
  'social science': '🌍',
  social: '🌍',
  english: '📖',
  tamil: '✍️',
}

function CustomTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    const data = payload[0].payload
    return (
      <div className="bg-white dark:bg-slate-950/95 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-base">{SUBJECT_ICONS[label.toLowerCase()] || '📚'}</span>
          <span className="font-bold text-sm text-slate-900 dark:text-white">{label}</span>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-4 mt-2 pt-2 border-t border-slate-200 dark:border-white/10">
          <span>Class Average:</span>
          <span className="font-mono font-bold text-base text-indigo-600 dark:text-primaryLight">
            {data.average}%
          </span>
        </div>
        <div className="mt-1.5 flex justify-end">
          <span className={`pill text-[10px] ${data.average >= 75 ? 'pill-success' : data.average >= 50 ? 'pill-warning' : 'pill-danger'}`}>
            {data.average >= 75 ? 'Distinction Level' : data.average >= 50 ? 'Moderate' : 'Needs Focus'}
          </span>
        </div>
      </div>
    )
  }
  return null
}

export default function TeacherClassAnalytics() {
  const { theme } = useTheme()
  const [sections, setSections] = useState<AssignedSection[]>([])
  const [sectionId, setSectionId] = useState('')
  const [examOptions, setExamOptions] = useState<ExamOption[]>([])
  const [examId, setExamId] = useState('')
  const [analytics, setAnalytics] = useState<ClassAnalytics | null>(null)
  const [selectedSubject, setSelectedSubject] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<AssignedSection[]>('/teacher/classes')
      .then((data) => {
        setSections(data)
        if (data.length > 0) setSectionId(data[0].section_id)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load your classes.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!sectionId) return
    setAnalytics(null)
    setExamId('')
    api.get<ExamOption[]>(`/teacher/exams?section_id=${sectionId}`)
      .then((data) => {
        setExamOptions(data)
        if (data.length > 0) setExamId(data[0].exam_id)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load examinations.'))
  }, [sectionId])

  useEffect(() => {
    if (!sectionId || !examId) return
    api.get<ClassAnalytics>(`/teacher/class-analytics?section_id=${sectionId}&exam_id=${examId}`)
      .then((data) => {
        setAnalytics(data)
        if (data.subject_rankings && Object.keys(data.subject_rankings).length > 0) {
          setSelectedSubject(Object.keys(data.subject_rankings)[0])
        }
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load analytics.'))
  }, [sectionId, examId])

  if (loading) return <SkeletonRows />

  const chartData = analytics
    ? Object.entries(analytics.subject_averages).map(([subject, avg]) => ({ subject, average: avg }))
    : []
  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Class Performance & Analytics"
        subtitle="In-depth examination statistics, colorful subject score distributions, and topper recognitions."
      />

      {/* Selectors */}
      <div className="grid sm:grid-cols-2 gap-4 max-w-xl">
        <div>
          <label className="label text-slate-700 dark:text-slate-300 font-bold">Target Class &amp; Section</label>
          <select className="input cursor-pointer font-medium bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            {sections.map((s) => (
              <option key={s.section_id} value={s.section_id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                Class {s.class_name} Section {s.section_name} ({s.academic_year})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label text-slate-700 dark:text-slate-300 font-bold">Assessment / Exam</label>
          <select className="input cursor-pointer font-medium bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" value={examId} onChange={(e) => setExamId(e.target.value)} disabled={examOptions.length === 0}>
            {examOptions.length === 0 && <option value="">No assessments available</option>}
            {examOptions.map((e) => (
              <option key={e.exam_id} value={e.exam_id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                {e.exam_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}

      {!analytics ? (
        <EmptyState
          message={examOptions.length === 0 ? "No assessments found for this class yet. Upload marks to view analytics." : "Select an assessment above to explore detailed performance metrics."}
          icon={BarChart3}
        />
      ) : (
        <>
          {/* Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard label="Class Average" value={`${analytics.class_average_percentage}%`} icon={Percent} tone="gold" hint="Overall score" />
            <MetricCard label="Highest Score" value={`${analytics.highest_percentage}%`} icon={ArrowUp} tone="leaf" hint="Top performer" />
            <MetricCard label="Lowest Score" value={`${analytics.lowest_percentage}%`} icon={ArrowDown} tone="clay" hint="Minimum score" />
            <MetricCard label="Students Assessed" value={`${analytics.students_with_marks}/${analytics.total_students}`} icon={Users2} tone="default" hint="Enrolled pool" />
          </div>

          {/* Subject Champions Section (Toppers) */}
          {analytics.subject_toppers && analytics.subject_toppers.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
                    <Trophy size={18} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      Subject Champions
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Highest scoring students across each subject in {analytics.exam_name}</p>
                  </div>
                </div>
                <span className="pill pill-warning text-xs font-bold">
                  <Crown size={12} /> {analytics.subject_toppers.length} Subjects
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {analytics.subject_toppers.map((topper, idx) => {
                  const color = SUBJECT_COLORS[idx % SUBJECT_COLORS.length]
                  return (
                    <motion.div
                      key={topper.subject_name}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      className="card relative overflow-hidden group hover:border-amber-400/50 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none"
                    >
                      {/* Glowing decorative background pill */}
                      <div
                        className="absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl opacity-20 group-hover:opacity-40 transition-opacity"
                        style={{ backgroundColor: color.solid }}
                      />

                      <div className="flex items-center justify-between mb-3">
                        <span className="text-2xl">{SUBJECT_ICONS[topper.subject_name.toLowerCase()] || '📚'}</span>
                        <span className="pill pill-success text-[10px] font-bold">
                          1st Rank
                        </span>
                      </div>

                      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        {topper.subject_name}
                      </div>

                      <div className="font-display font-bold text-base text-slate-900 dark:text-white truncate mt-1">
                        {topper.student_name}
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200 dark:border-white/10">
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {topper.roll_number}
                        </span>
                        <div className="text-right">
                          <span className="font-display font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                            {topper.marks_obtained}/{topper.max_marks}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-1">({topper.percentage}%)</span>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Vibrant Chart Card */}
          <div className="card space-y-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp size={18} className="text-indigo-600 dark:text-primaryLight" />
                  <span>Subject Score Averages — {analytics.exam_name}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Class benchmark comparison across all assessed subjects</p>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> ≥ 75% High</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> 50-74% Mid</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> &lt; 50% Low</span>
              </div>
            </div>

            {/* Recharts Container */}
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.2)" vertical={false} />
                  <XAxis
                    dataKey="subject"
                    stroke="#94A3B8"
                    fontSize={12}
                    tickLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={12}
                    tickLine={false}
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }} />
                  <Bar
                    dataKey="average"
                    radius={[8, 8, 0, 0]}
                    animationDuration={1000}
                  >
                    {chartData.map((_, index) => {
                      const color = SUBJECT_COLORS[index % SUBJECT_COLORS.length]
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={color.gradient}
                          stroke={color.solid}
                        />
                      )
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Performance Extremes (Top 5 & Support) */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Top 5 Performers */}
            <div className="card space-y-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
                    <Trophy size={16} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Overall Class Toppers</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Highest aggregate percentage</p>
                  </div>
                </div>
                <span className="pill pill-warning text-[10px]">Top 5</span>
              </div>

              <div className="space-y-2.5">
                {analytics.top_performers.map((s, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-white/10 hover:border-amber-400/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                        i === 0 ? 'bg-amber-400 text-slate-950 shadow-glowGold' :
                        i === 1 ? 'bg-slate-300 text-slate-950' :
                        i === 2 ? 'bg-amber-700 text-white' :
                        'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}>
                        {i + 1}
                      </span>
                      <span className="font-medium text-sm text-slate-900 dark:text-white">{s.full_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                        {s.percentage}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Students Needing Academic Support */}
            <div className="card space-y-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-500 flex items-center justify-center">
                    <AlertCircle size={16} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Academic Focus Needed</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Students who would benefit from remedial sessions</p>
                  </div>
                </div>
                <span className="pill pill-danger text-[10px]">Support</span>
              </div>

              <div className="space-y-2.5">
                {analytics.students_needing_support.map((s, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-white/10 hover:border-rose-500/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </div>
                      <span className="font-medium text-sm text-slate-900 dark:text-white">{s.full_name}</span>
                    </div>
                    <span className="font-mono font-semibold text-sm text-rose-600 dark:text-rose-400">
                      {s.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Subject-Wise Student Leaderboard Explorer */}
          {analytics.subject_rankings && Object.keys(analytics.subject_rankings).length > 0 && (
            <div className="card space-y-6 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-primaryLight flex items-center justify-center">
                    <GraduationCap size={18} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      Subject Student Leaderboard
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Full student ranking and score breakdown for your subject
                    </p>
                  </div>
                </div>

                {/* Subject Selector Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {Object.keys(analytics.subject_rankings).map((subName) => (
                    <button
                      key={subName}
                      type="button"
                      onClick={() => setSelectedSubject(subName)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        selectedSubject === subName
                          ? 'bg-indigo-600 text-white shadow-glow'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      <span>{SUBJECT_ICONS[subName.toLowerCase()] || '📚'}</span>
                      <span>{subName}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Leaderboard Table for Selected Subject */}
              {selectedSubject && analytics.subject_rankings[selectedSubject] ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/10 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4 font-bold">Rank</th>
                        <th className="py-3 px-4 font-bold">Student Name</th>
                        <th className="py-3 px-4 font-bold">Roll Number</th>
                        <th className="py-3 px-4 font-bold text-right">Marks Scored</th>
                        <th className="py-3 px-4 font-bold text-right">Percentage</th>
                        <th className="py-3 px-4 font-bold text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {analytics.subject_rankings[selectedSubject].map((entry) => (
                        <tr
                          key={entry.roll_number + entry.rank}
                          className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-bold">
                            <span className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs ${
                              entry.rank === 1 ? 'bg-amber-400 text-slate-950 shadow-glowGold font-bold' :
                              entry.rank === 2 ? 'bg-slate-300 text-slate-950 font-bold' :
                              entry.rank === 3 ? 'bg-amber-700 text-white font-bold' :
                              'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium'
                            }`}>
                              {entry.rank}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            {entry.student_name}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono text-slate-500 dark:text-slate-400">
                            {entry.roll_number}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {entry.marks_obtained} <span className="text-slate-400 dark:text-slate-500 font-normal">/ {entry.max_marks}</span>
                          </td>
                          <td className="py-3 px-4 text-right font-display font-bold text-indigo-600 dark:text-primaryLight">
                            {entry.percentage}%
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`pill text-[10px] font-bold ${
                              entry.percentage >= 75 ? 'pill-success' : entry.percentage >= 50 ? 'pill-warning' : 'pill-danger'
                            }`}>
                              {entry.percentage >= 75 ? 'Distinction' : entry.percentage >= 50 ? 'Pass' : 'Remedial'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-500 dark:text-slate-400 text-xs">
                  Select a subject above to view its student rankings.
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
