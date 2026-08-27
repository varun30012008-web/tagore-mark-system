import { Inbox, AlertCircle, ChevronLeft, ChevronRight, Search, Sparkles } from 'lucide-react'

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          {title}
        </h1>
        {subtitle && <p className="text-slate-500 dark:text-textMuted text-sm mt-1.5 leading-relaxed font-medium">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  )
}

export function Loading() {
  return <SkeletonCards />
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
          <div className="h-3.5 w-28 bg-slate-800/80 rounded-md mb-4" />
          <div className="h-8 w-20 bg-slate-800/80 rounded-lg" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="card p-0 overflow-hidden border border-border">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center justify-between px-6 py-4.5 border-b last:border-0 border-border/60">
          <div className="space-y-2">
            <div className="h-3.5 w-44 bg-slate-800/80 rounded-md" />
            <div className="h-2.5 w-24 bg-slate-800/50 rounded-md" />
          </div>
          <div className="h-6 w-20 bg-slate-800/80 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 text-rose-300 text-sm bg-rose-950/40 border border-rose-500/30 rounded-xl px-4 py-3.5 my-4 backdrop-blur-md shadow-lg shadow-rose-950/20">
      <AlertCircle size={18} strokeWidth={2} className="text-rose-400 flex-shrink-0 mt-0.5" />
      <span className="leading-snug">{message}</span>
    </div>
  )
}

export function EmptyState({ message, icon: Icon = Inbox }: { message: string; icon?: React.ElementType }) {
  return (
    <div className="card text-center py-14 flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-3.5 shadow-glow">
        <Icon size={24} strokeWidth={1.5} className="text-primaryLight" />
      </div>
      <p className="text-textMuted text-sm max-w-sm mx-auto leading-relaxed">{message}</p>
    </div>
  )
}

export function trendColor(trend: string | null) {
  if (trend === 'IMPROVING') return 'pill-success'
  if (trend === 'DECLINING') return 'pill-danger'
  return 'pill-neutral'
}

export function Pagination({
  page, totalPages, onChange,
}: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-center gap-2 mt-6">
      <button
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className="btn-secondary !px-3 !py-1.5 text-xs font-medium"
      >
        <ChevronLeft size={14} strokeWidth={2} /> Previous
      </button>
      <span className="text-xs font-medium text-textMuted px-3 py-1 bg-surface rounded-lg border border-border">
        Page {page} of {totalPages}
      </span>
      <button
        onClick={() => onChange(Math.min(totalPages, page + 1))}
        disabled={page >= totalPages}
        className="btn-secondary !px-3 !py-1.5 text-xs font-medium"
      >
        Next <ChevronRight size={14} strokeWidth={2} />
      </button>
    </div>
  )
}

export function SearchInput({
  value, onChange, placeholder = 'Search…',
}: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full max-w-xs">
      <input
        className="input pl-10 pr-4 py-2 text-sm bg-slate-900/90"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      <Search size={16} strokeWidth={2} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textDim" />
    </div>
  )
}

