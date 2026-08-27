import { useEffect, useState } from 'react'
import { Sparkles, Gauge, TrendingUp, TrendingDown, Minus, Info, Brain, Target, BarChart3, AlertCircle } from 'lucide-react'
import { motion } from 'framer-motion'
import { api, ApiError } from '../../services/api'
import type { Prediction } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'

const CONFIDENCE_WIDTH: Record<string, string> = { LOW: '33%', MEDIUM: '66%', HIGH: '100%' }
const CONFIDENCE_COLOR: Record<string, string> = {
  LOW: 'bg-rose-500',
  MEDIUM: 'bg-amber-500',
  HIGH: 'bg-emerald-500',
}
const CONFIDENCE_LABEL: Record<string, string> = {
  LOW: 'Low (1 exam)',
  MEDIUM: 'Medium (2–4 exams)',
  HIGH: 'High (5+ exams)',
}
const TREND_META: Record<string, { icon: React.ElementType; label: string; color: string; bg: string }> = {
  IMPROVING: { icon: TrendingUp,   label: 'Improving 📈', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30' },
  DECLINING: { icon: TrendingDown, label: 'Declining 📉', color: 'text-rose-600 dark:text-rose-400',      bg: 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30' },
  STABLE:    { icon: Minus,        label: 'Stable ➡️',    color: 'text-sky-600 dark:text-sky-400',        bg: 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30' },
}

export default function StudentPrediction() {
  const [prediction, setPrediction] = useState<Prediction | null>(null)
  const [loading, setLoading] = useState(true)
  const [notEnoughData, setNotEnoughData] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<Prediction>('/students/me/prediction')
      .then(setPrediction)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotEnoughData(true)
        else setError(err instanceof ApiError ? err.message : 'Failed to load prediction.')
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <SkeletonRows />
  if (error) return <ErrorNotice message={error} />

  const trend = prediction?.trend ?? 'STABLE'
  const trendMeta = TREND_META[trend] ?? TREND_META.STABLE
  const TrendIcon = trendMeta.icon

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Performance Prediction"
        subtitle="Estimated board exam score range based on your internal examination history."
      />

      {notEnoughData || !prediction ? (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 max-w-xl text-center p-10 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
              <Brain size={32} />
            </div>
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">Not Enough Data Yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              AI predictions require at least <strong className="text-slate-700 dark:text-slate-300">1 completed exam</strong> with marks. Keep appearing for your internal tests — the AI will generate a prediction once data is available!
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-amber-600 dark:text-amber-400 font-semibold">
              <AlertCircle size={14} />
              <span>Ask your teacher to upload your mark sheet</span>
            </div>
          </div>
        </motion.div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6 max-w-4xl">
          {/* Main Prediction Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-2 card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none space-y-6"
          >
            {/* Header */}
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-primary/20 flex items-center justify-center text-indigo-600 dark:text-primaryLight">
                <Brain size={18} />
              </div>
              <div>
                <div className="font-display font-bold text-base text-slate-900 dark:text-white">Board Exam Estimate</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Heuristic AI Model · v1</div>
              </div>
              <span className="ml-auto text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight border border-indigo-200 dark:border-primary/30">
                ⚠️ Estimate Only
              </span>
            </div>

            {/* Score Range */}
            <div className="text-center py-4 px-6 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-primary/10 dark:to-purple-500/10 border border-indigo-100 dark:border-primary/20">
              <div className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
                Predicted Score Range (out of {prediction.predicted_max_total})
              </div>
              <div className="flex items-baseline justify-center gap-3">
                <div className="text-4xl font-display font-black text-slate-900 dark:text-white tabular-nums">
                  {prediction.predicted_min ?? '—'}
                </div>
                <div className="text-2xl text-slate-400 dark:text-slate-500 font-light">–</div>
                <div className="text-4xl font-display font-black text-indigo-600 dark:text-primaryLight tabular-nums">
                  {prediction.predicted_max ?? '—'}
                </div>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                ≈ {prediction.predicted_min != null && prediction.predicted_max_total ? Math.round((prediction.predicted_min / prediction.predicted_max_total) * 100) : '—'}%
                – {prediction.predicted_max != null && prediction.predicted_max_total ? Math.round((prediction.predicted_max / prediction.predicted_max_total) * 100) : '—'}% marks
              </div>
            </div>

            {/* Confidence Bar */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <Gauge size={14} />
                  <span>Prediction Confidence</span>
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {prediction.confidence ? (CONFIDENCE_LABEL[prediction.confidence] ?? prediction.confidence) : '—'}
                </span>
              </div>
              <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200 dark:border-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: prediction.confidence ? (CONFIDENCE_WIDTH[prediction.confidence] ?? '0%') : '0%' }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className={`h-full rounded-full ${prediction.confidence ? (CONFIDENCE_COLOR[prediction.confidence] ?? 'bg-indigo-500') : 'bg-indigo-500'}`}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                More exams = higher confidence. Appear in all internal tests for a better prediction.
              </p>
            </div>

            {/* Trend */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <BarChart3 size={14} />
                Performance Trend:
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${trendMeta.bg} ${trendMeta.color}`}>
                <TrendIcon size={13} strokeWidth={2.5} />
                {trendMeta.label}
              </span>
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3.5 border border-slate-200 dark:border-white/10">
              <Info size={15} className="flex-shrink-0 mt-0.5 text-slate-400 dark:text-slate-500" />
              <span className="leading-relaxed">
                This is an <strong className="text-slate-700 dark:text-slate-300">informal estimate</strong> generated from your internal exam performance. It is not an official score and should not be used for admissions or results decisions. Board exam results depend on many factors beyond internal marks.
              </span>
            </div>
          </motion.div>

          {/* Side Tips Card */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-sm">
              <Sparkles size={16} />
              <span>How to Improve</span>
            </div>
            <ul className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {[
                { icon: Target, tip: 'Aim for 80%+ in every internal exam to push the predicted range higher.' },
                { icon: BarChart3, tip: 'Check your Performance page to find which subjects are dragging your average down.' },
                { icon: TrendingUp, tip: 'Consistent improvement across exams signals an "IMPROVING" trend to the AI.' },
                { icon: Brain, tip: 'Confidence goes from LOW → HIGH as you complete more exams. Every test counts!' },
              ].map(({ icon: Icon, tip }, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-lg bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon size={11} />
                  </div>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </div>
  )
}
