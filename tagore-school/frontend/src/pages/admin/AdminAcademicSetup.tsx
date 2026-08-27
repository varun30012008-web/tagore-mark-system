import { useEffect, useState, FormEvent } from 'react'
import { api, ApiError } from '../../services/api'
import type { AcademicYear, SchoolClass, Section, Subject } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice } from '../../components/Common'
import { useToast } from '../../context/ToastContext'

export default function AdminAcademicSetup() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [classes, setClasses] = useState<SchoolClass[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { showToast } = useToast()

  const [yearLabel, setYearLabel] = useState('')
  const [className, setClassName] = useState('')
  const [classYearId, setClassYearId] = useState('')
  const [sectionName, setSectionName] = useState('')
  const [sectionClassId, setSectionClassId] = useState('')
  const [subjectName, setSubjectName] = useState('')

  function reload() {
    Promise.all([
      api.get<AcademicYear[]>('/admin/academic-years'),
      api.get<SchoolClass[]>('/admin/classes'),
      api.get<Section[]>('/admin/sections'),
      api.get<Subject[]>('/admin/subjects'),
    ])
      .then(([y, c, s, sub]) => {
        setYears(y); setClasses(c); setSections(s); setSubjects(sub)
        if (y.length > 0 && !classYearId) setClassYearId(y[0].id)
        if (c.length > 0 && !sectionClassId) setSectionClassId(c[0].id)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load academic data.'))
      .finally(() => setLoading(false))
  }

  useEffect(reload, [])

  async function handleCreateYear(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/admin/academic-years', { label: yearLabel, is_active: true })
      setYearLabel('')
      showToast('Academic year created.', 'success')
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create academic year.')
    }
  }

  async function handleCreateClass(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/admin/classes', { academic_year_id: classYearId, name: className })
      setClassName('')
      showToast('Class created.', 'success')
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create class.')
    }
  }

  async function handleCreateSection(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/admin/sections', { class_id: sectionClassId, name: sectionName })
      setSectionName('')
      showToast('Section created.', 'success')
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create section.')
    }
  }

  async function handleCreateSubject(e: FormEvent) {
    e.preventDefault()
    try {
      await api.post('/admin/subjects', { name: subjectName })
      setSubjectName('')
      showToast('Subject created.', 'success')
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create subject.')
    }
  }

  if (loading) return <SkeletonRows />

  return (
    <div>
      <PageHeader title="Academic Setup" subtitle="Manage academic years, classes, sections, and subjects." />
      {error && <ErrorNotice message={error} />}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="card">
          <h3 className="font-display font-semibold mb-3">Academic Years</h3>
          <form onSubmit={handleCreateYear} className="flex gap-2 mb-4">
            <input className="input" placeholder="2026-2027" value={yearLabel} onChange={(e) => setYearLabel(e.target.value)} required />
            <button className="btn-gold whitespace-nowrap">Add</button>
          </form>
          <ul className="text-sm space-y-1">
            {years.map((y) => (
              <li key={y.id} className="flex justify-between text-slate-900 dark:text-white">
                <span>{y.label}</span>
                {y.is_active && <span className="pill text-xs font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30">Active</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h3 className="font-display font-semibold mb-3">Classes</h3>
          <form onSubmit={handleCreateClass} className="space-y-2 mb-4">
            <select className="input" value={classYearId} onChange={(e) => setClassYearId(e.target.value)}>
              {years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </select>
            <div className="flex gap-2">
              <input className="input" placeholder="e.g. 10" value={className} onChange={(e) => setClassName(e.target.value)} required />
              <button className="btn-gold whitespace-nowrap">Add</button>
            </div>
          </form>
          <ul className="text-sm space-y-1">
            {classes.map((c) => <li key={c.id}>Class {c.name}</li>)}
          </ul>
        </section>

        <section className="card">
          <h3 className="font-display font-semibold mb-3">Sections</h3>
          <form onSubmit={handleCreateSection} className="space-y-2 mb-4">
            <select className="input" value={sectionClassId} onChange={(e) => setSectionClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>Class {c.name}</option>)}
            </select>
            <div className="flex gap-2">
              <input className="input" placeholder="e.g. A" value={sectionName} onChange={(e) => setSectionName(e.target.value)} required />
              <button className="btn-gold whitespace-nowrap">Add</button>
            </div>
          </form>
          <ul className="text-sm space-y-1">
            {sections.map((s) => <li key={s.id}>Section {s.name}</li>)}
          </ul>
        </section>

        <section className="card">
          <h3 className="font-display font-semibold mb-3">Subjects</h3>
          <form onSubmit={handleCreateSubject} className="flex gap-2 mb-4">
            <input className="input" placeholder="e.g. Mathematics" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} required />
            <button className="btn-gold whitespace-nowrap">Add</button>
          </form>
          <ul className="text-sm space-y-1">
            {subjects.map((s) => <li key={s.id}>{s.name}</li>)}
          </ul>
        </section>
      </div>
    </div>
  )
}
