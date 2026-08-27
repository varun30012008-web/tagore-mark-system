import { useEffect, useState } from 'react'
import { api, ApiError } from '../../services/api'
import type { UploadHistoryItem, Paginated } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState, Pagination } from '../../components/Common'

function statusStyle(status: string) {
  if (status === 'COMPLETED') return 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
  if (status === 'FAILED') return 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
  return 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30'
}

export default function TeacherUploadHistory() {
  const [result, setResult] = useState<Paginated<UploadHistoryItem> | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    api.get<Paginated<UploadHistoryItem>>(`/teacher/uploads?page=${page}&page_size=15`)
      .then(setResult)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load upload history.'))
      .finally(() => setLoading(false))
  }, [page])

  if (loading) return <SkeletonRows count={6} />
  if (error) return <ErrorNotice message={error} />

  return (
    <div className="space-y-6">
      <PageHeader title="Upload History" subtitle="Every Excel file you've uploaded, permanently recorded with its processing result." />

      {!result || result.items.length === 0 ? (
        <EmptyState message="You haven't uploaded any mark sheets yet." />
      ) : (
        <>
          <div className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-0 overflow-hidden overflow-x-auto shadow-sm dark:shadow-none">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-white/10 text-left">
                  <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300">File</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300">Class</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300">Exam</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300 text-center">Status</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300 text-right">Saved / Failed</th>
                  <th className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-300">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {result.items.map((u) => (
                  <tr key={u.upload_id} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                    <td className="px-5 py-3 text-slate-900 dark:text-white font-medium truncate max-w-[200px]">{u.original_filename}</td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">{u.section_label ?? '—'}</td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">{u.exam_name ?? '—'}</td>
                    <td className="px-5 py-3 text-center">
                      <span className={`pill text-xs font-bold ${statusStyle(u.status)}`}>{u.status.replace(/_/g, ' ')}</span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{u.success_count}</span>
                      <span className="text-slate-400 dark:text-slate-500"> / </span>
                      <span className="font-bold text-rose-600 dark:text-rose-400">{u.failure_count}</span>
                    </td>
                    <td className="px-5 py-3 text-slate-500 dark:text-slate-400 text-xs">{new Date(u.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={result.page} totalPages={result.total_pages} onChange={setPage} />
        </>
      )}
    </div>
  )
}
