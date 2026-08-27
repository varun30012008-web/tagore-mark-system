import type { LucideIcon } from 'lucide-react'
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'

interface MetricCardProps {
  label: string
  value: string | number
  icon?: LucideIcon
  hint?: string
  trend?: 'up' | 'down' | 'flat'
  tone?: 'default' | 'gold' | 'leaf' | 'clay'
}

const TONE_STYLES: Record<string, string> = {
  default: 'bg-primary/10 text-primaryLight border border-primary/20 shadow-glow',
  gold: 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-glowGold',
  leaf: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
  clay: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
}

const TREND_ICON = { up: ArrowUpRight, down: ArrowDownRight, flat: Minus }
const TREND_COLOR = { up: 'text-emerald-400', down: 'text-rose-400', flat: 'text-textDim' }

export default function MetricCard({ label, value, icon: Icon, hint, trend, tone = 'default' }: MetricCardProps) {
  const TrendIcon = trend ? TREND_ICON[trend] : null

  return (
    <div className="card card-interactive flex items-start justify-between gap-3 p-5 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">{label}</div>
        <div className="text-2xl md:text-3xl font-display font-black text-slate-900 dark:text-white mt-2 leading-none">{value}</div>
        {hint && (
          <div className={`text-xs mt-2 flex items-center gap-1 font-medium ${trend ? TREND_COLOR[trend] : 'text-slate-500 dark:text-slate-400'}`}>
            {TrendIcon && <TrendIcon size={14} strokeWidth={2.5} />}
            {hint}
          </div>
        )}
      </div>
      {Icon && (
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 ${TONE_STYLES[tone]}`}>
          <Icon size={20} strokeWidth={2} />
        </div>
      )}
    </div>
  )
}

