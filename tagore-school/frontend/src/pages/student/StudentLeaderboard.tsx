import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Trophy, Medal, Crown, Star, Sparkles, Award,
  BookOpen, Users, User, ArrowRight, CheckCircle2
} from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { ExamSummary, LeaderboardEntry, SubjectTopper } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'

const SUBJECT_ICONS: Record<string, string> = {
  mathematics: '📐',
  maths: '📐',
  science: '🔬',
  'social science': '🌍',
  social: '🌍',
  english: '📖',
  tamil: '✍️',
}

export default function StudentLeaderboard() {
  const [exams, setExams] = useState<ExamSummary[]>([])
  const [selectedExam, setSelectedExam] = useState<string>('')
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [subjectToppers, setSubjectToppers] = useState<SubjectTopper[]>([])
  const [activeTab, setActiveTab] = useState<'overall' | 'subjects'>('overall')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<ExamSummary[]>('/students/me/exams')
      .then((data) => {
        setExams(data)
        if (data.length > 0) setSelectedExam(data[data.length - 1].exam_id)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load examinations.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedExam) return
    setError(null)
    Promise.all([
      api.get<LeaderboardEntry[]>(`/students/me/leaderboard?exam_id=${selectedExam}`),
      api.get<SubjectTopper[]>(`/students/me/subject-toppers?exam_id=${selectedExam}`),
    ])
      .then(([leadData, topData]) => {
        setEntries(leadData)
        setSubjectToppers(topData)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load leaderboard.'))
  }, [selectedExam])

  if (loading) return <SkeletonRows />

  const top1 = entries.find((e) => e.rank === 1)
  const top2 = entries.find((e) => e.rank === 2)
  const top3 = entries.find((e) => e.rank === 3)
  const podiumRollNumbers = new Set([top1, top2, top3].flatMap((entry) => entry ? [entry.roll_number] : []))
  const restEntries = entries.filter((entry) => !podiumRollNumbers.has(entry.roll_number))

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Class Leaderboard & Champions"
        subtitle="Celebrate the top academic performers and subject champions across your section."
      />

      {exams.length === 0 ? (
        <EmptyState message="No assessments available for your class yet." icon={Trophy} />
      ) : (
        <>
          {/* Exam Selector & Tabs */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="w-full sm:w-72">
              <label className="label text-slate-700 dark:text-slate-300 font-bold">Select Examination</label>
              <select
                className="input cursor-pointer font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                value={selectedExam}
                onChange={(e) => setSelectedExam(e.target.value)}
              >
                {exams.map((e) => (
                  <option key={e.exam_id} value={e.exam_id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {e.exam_name}
                  </option>
                ))}
              </select>
            </div>

            {/* View Mode Toggle Tabs */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('overall')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'overall'
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-glowGold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Trophy size={14} />
                <span>Overall Podium</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('subjects')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'subjects'
                    ? 'bg-gradient-to-r from-indigo-500 to-primary text-white shadow-glow'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Crown size={14} />
                <span>Subject Champions</span>
              </button>
            </div>
          </div>

          {error && <ErrorNotice message={error} />}

          <AnimatePresence mode="wait">
            {activeTab === 'overall' ? (
              <motion.div
                key="overall-tab"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-8"
              >
                {/* 3D Top 3 Podium Cards */}
                {entries.length >= 1 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end pt-8 pb-4">
                    {/* Rank 2 (Silver) */}
                    {top2 ? (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className={`card relative text-center border-slate-300 dark:border-slate-400/40 p-6 bg-white dark:bg-slate-900/80 shadow-sm dark:shadow-none ${top2.is_me ? 'ring-2 ring-indigo-400' : ''}`}
                      >
                        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 font-extrabold text-lg flex items-center justify-center shadow-lg">
                          2
                        </div>
                        <span className="pill bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold mb-2 border border-slate-200 dark:border-slate-700">
                          🥈 2nd Place · Silver
                        </span>
                        <h4 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate mt-1">
                          {top2.full_name}
                        </h4>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Roll No. {top2.roll_number}</div>
                        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-around">
                          <div>
                            <div className="font-display font-bold text-lg text-slate-900 dark:text-white">{top2.percentage}%</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Percentage</div>
                          </div>
                          <div>
                            <div className="font-display font-bold text-lg text-indigo-600 dark:text-primaryLight">{top2.total_obtained}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Total Marks</div>
                          </div>
                        </div>
                        {top2.is_me && (
                          <span className="pill pill-success text-[10px] font-bold mt-3">You</span>
                        )}
                      </motion.div>
                    ) : <div />}

                    {/* Rank 1 (Gold - Center & Elevated) */}
                    {top1 && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className={`card relative text-center border-amber-400/80 p-8 shadow-glowGold -mt-4 bg-white dark:bg-slate-900/90 ${top1.is_me ? 'ring-4 ring-amber-400' : ''}`}
                      >
                        <div className="absolute -top-5 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-glowGold">
                          <Crown size={22} className="animate-bounce" />
                        </div>

                        <div className="w-16 h-16 mx-auto mb-3 mt-2 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 font-black text-2xl flex items-center justify-center shadow-xl">
                          1
                        </div>
                        <span className="pill pill-warning text-xs font-extrabold mb-2 shadow-inner">
                          🥇 1st Place · Class Champion
                        </span>
                        <h4 className="font-display font-bold text-xl text-slate-900 dark:text-white truncate mt-1">
                          {top1.full_name}
                        </h4>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Roll No. {top1.roll_number}</div>
                        <div className="mt-5 pt-3 border-t border-amber-400/30 flex items-center justify-around">
                          <div>
                            <div className="font-display font-bold text-2xl text-amber-600 dark:text-amber-400">{top1.percentage}%</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Percentage</div>
                          </div>
                          <div>
                            <div className="font-display font-bold text-2xl text-emerald-600 dark:text-emerald-400">{top1.total_obtained}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Total Marks</div>
                          </div>
                        </div>
                        {top1.is_me && (
                          <span className="pill pill-success text-[10px] font-bold mt-3">You</span>
                        )}
                      </motion.div>
                    )}

                    {/* Rank 3 (Bronze) */}
                    {top3 ? (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className={`card relative text-center border-amber-700/40 p-6 bg-white dark:bg-slate-900/80 shadow-sm dark:shadow-none ${top3.is_me ? 'ring-2 ring-indigo-400' : ''}`}
                      >
                        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-amber-600 to-amber-800 text-white font-extrabold text-lg flex items-center justify-center shadow-lg">
                          3
                        </div>
                        <span className="pill bg-amber-100 dark:bg-amber-800/20 text-amber-800 dark:text-amber-500 text-[10px] font-bold mb-2 border border-amber-200 dark:border-amber-700/40">
                          🥉 3rd Place · Bronze
                        </span>
                        <h4 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate mt-1">
                          {top3.full_name}
                        </h4>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Roll No. {top3.roll_number}</div>
                        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-around">
                          <div>
                            <div className="font-display font-bold text-lg text-slate-900 dark:text-white">{top3.percentage}%</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Percentage</div>
                          </div>
                          <div>
                            <div className="font-display font-bold text-lg text-indigo-600 dark:text-primaryLight">{top3.total_obtained}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Total Marks</div>
                          </div>
                        </div>
                        {top3.is_me && (
                          <span className="pill pill-success text-[10px] font-bold mt-3">You</span>
                        )}
                      </motion.div>
                    ) : <div />}
                  </div>
                )}

                {/* Extended Leaderboard List */}
                {restEntries.length > 0 && (
                  <div className="card space-y-3 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-2">
                      Class Leaderboard
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-white/10">
                      {restEntries.map((entry) => (
                        <div
                          key={entry.rank + entry.roll_number}
                          className={`flex items-center justify-between py-3.5 px-3 rounded-xl transition-colors ${
                            entry.is_me ? 'bg-indigo-50 dark:bg-primary/10 border border-indigo-200 dark:border-primary/30' : 'hover:bg-slate-50 dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <span className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 font-bold text-xs flex items-center justify-center">
                              #{entry.rank}
                            </span>
                            <div>
                              <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                <span>{entry.full_name}</span>
                                {entry.is_me && <span className="pill pill-success text-[10px] font-bold">You</span>}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">Roll: {entry.roll_number}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-display font-bold text-base text-slate-900 dark:text-white">{entry.percentage}%</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{entry.total_obtained} total marks</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              /* Subject Champions Tab */
              <motion.div
                key="subjects-tab"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight flex items-center justify-center">
                    <Crown size={18} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      Subject-Wise Gold Medalists
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Highest scorer in each individual subject</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {subjectToppers.map((topper, idx) => (
                    <motion.div
                      key={topper.subject_name}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      className={`card relative overflow-hidden bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 hover:border-indigo-400/50 shadow-sm dark:shadow-none transition-all ${
                        topper.is_me ? 'ring-2 ring-amber-400 bg-amber-50/50 dark:bg-amber-500/5' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl">{SUBJECT_ICONS[topper.subject_name.toLowerCase()] || '📚'}</span>
                          <div>
                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                              {topper.subject_name}
                            </span>
                            <span className="pill pill-warning text-[10px] font-bold mt-0.5">
                              🥇 Subject Topper
                            </span>
                          </div>
                        </div>
                        {topper.is_me && (
                          <span className="pill pill-success text-[10px] font-bold">You</span>
                        )}
                      </div>

                      <div className="font-display font-bold text-lg text-slate-900 dark:text-white truncate mt-2">
                        {topper.student_name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                        Roll: {topper.roll_number}
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between">
                        <span className="text-xs text-slate-500 dark:text-slate-400">Score Obtained:</span>
                        <div className="text-right">
                          <span className="font-display font-bold text-lg text-emerald-600 dark:text-emerald-400">
                            {topper.marks_obtained}/{topper.max_marks}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5 font-bold">({topper.percentage}%)</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  )
}

