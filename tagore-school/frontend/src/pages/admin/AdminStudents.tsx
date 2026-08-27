import { useEffect, useState, FormEvent } from 'react'
import { api, ApiError } from '../../services/api'
import type { StudentRow, Section, Paginated } from '../../types'
import { PageHeader, ErrorNotice, EmptyState, SkeletonRows, Pagination, SearchInput } from '../../components/Common'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'

export default function AdminStudents() {
  const { showToast } = useToast()
  const confirm = useConfirm()

  const [sections, setSections] = useState<Section[]>([])
  const [sectionId, setSectionId] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<StudentRow> | null>(null)
  const [loading, setLoading] = useState(true)
  const [listLoading, setListLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [rollNumber, setRollNumber] = useState('')
  const [dob, setDob] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    api.get<Section[]>('/admin/sections')
      .then((data) => {
        setSections(data)
        if (data.length > 0) setSectionId(data[0].id)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load sections.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { setPage(1) }, [sectionId, debouncedSearch])

  useEffect(() => {
    if (!sectionId) return
    setListLoading(true)
    const params = new URLSearchParams({ section_id: sectionId, page: String(page), page_size: '10' })
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())
    api.get<Paginated<StudentRow>>(`/admin/students?${params.toString()}`)
      .then(setResult)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load students.'))
      .finally(() => setListLoading(false))
  }, [sectionId, debouncedSearch, page])

  function reloadCurrentPage() {
    if (!sectionId) return
    const params = new URLSearchParams({ section_id: sectionId, page: String(page), page_size: '10' })
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())
    api.get<Paginated<StudentRow>>(`/admin/students?${params.toString()}`).then(setResult).catch(() => null)
  }

  async function handleCreateStudent(e: FormEvent) {
    e.preventDefault()
    setCreating(true)
    try {
      await api.post('/admin/students', {
        full_name: fullName, roll_number: rollNumber, date_of_birth: dob, section_id: sectionId,
      })
      setFullName(''); setRollNumber(''); setDob('')
      showToast(`Student account created — username ${rollNumber}, password is their date of birth.`, 'success')
      reloadCurrentPage()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to create student.', 'error')
    } finally {
      setCreating(false)
    }
  }

  async function toggleActive(student: StudentRow) {
    const nextState = !student.is_active
    const ok = await confirm({
      title: nextState ? 'Reactivate student?' : 'Deactivate student?',
      message: nextState
        ? `${student.full_name} will be able to sign in again.`
        : `${student.full_name} will no longer be able to sign in. Their marks and history are kept.`,
      confirmLabel: nextState ? 'Reactivate' : 'Deactivate',
      danger: !nextState,
    })
    if (!ok) return
    try {
      await api.patch(`/admin/students/${student.id}/status?is_active=${nextState}`)
      showToast(`${student.full_name} ${nextState ? 'reactivated' : 'deactivated'}.`, 'success')
      reloadCurrentPage()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update student status.', 'error')
    }
  }

  if (loading) return <SkeletonRows />

  return (
    <div>
      <PageHeader title="Students" subtitle="Manually add a student, or view students created automatically via Excel upload." />
      {error && <ErrorNotice message={error} />}

      <div className="mb-6 flex flex-wrap gap-4 items-end">
        <div className="max-w-xs">
          <label className="label">Section</label>
          <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name, roll no, or username…" />
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <section className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 md:col-span-1">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-3">Add student manually</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Most students are created automatically from Excel uploads. Use this only for one-off additions.
          </p>
          <form onSubmit={handleCreateStudent} className="space-y-3">
            <input className="input" placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <input className="input" placeholder="Roll number" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} required />
            <input className="input" placeholder="DD-MM-YYYY" value={dob} onChange={(e) => setDob(e.target.value)} required />
            <button className="btn-gold w-full" disabled={creating}>
              {creating ? 'Creating…' : 'Create student account'}
            </button>
          </form>
        </section>

        <section className="card bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 md:col-span-2 p-0 overflow-hidden">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white px-5 pt-5 mb-3">
            Students in this section {result ? <span className="text-slate-500 dark:text-slate-400 font-normal text-sm">({result.total})</span> : null}
          </h3>
          {listLoading ? (
            <div className="px-5 pb-5"><SkeletonRows count={4} /></div>
          ) : !result || result.items.length === 0 ? (
            <div className="px-5 pb-5"><EmptyState message="No students match this section/search." /></div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {result.items.map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{s.full_name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Roll No. {s.roll_number} · Username: {s.username}</div>
                    </div>
                    <button
                      onClick={() => toggleActive(s)}
                      className={`pill text-xs font-bold transition-transform active:scale-95 ${s.is_active ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30' : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'}`}
                    >
                      {s.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>
              <div className="px-5 pb-5">
                <Pagination page={result.page} totalPages={result.total_pages} onChange={setPage} />
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
