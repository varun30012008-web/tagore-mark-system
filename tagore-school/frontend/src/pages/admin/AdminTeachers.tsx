import { useEffect, useState, useMemo, FormEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  UserPlus, Link2, Users, CheckCircle2, XCircle, Search,
  Eye, EyeOff, Shield, Mail, AtSign, RefreshCw, Sparkles,
  KeyRound, UserCheck, BookOpen, Layers, Check, Copy
} from 'lucide-react'
import { api, ApiError } from '../../services/api'
import type { Teacher, Section, Subject } from '../../types'
import { PageHeader, SkeletonCards, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'

export default function AdminTeachers() {
  const { showToast } = useToast()
  const confirm = useConfirm()

  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Forms loading state
  const [creating, setCreating] = useState(false)
  const [assigning, setAssigning] = useState(false)

  // Creation form state
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [copiedUser, setCopiedUser] = useState<string | null>(null)

  // Assignment form state
  const [assignTeacherId, setAssignTeacherId] = useState('')
  const [assignSectionId, setAssignSectionId] = useState('')
  const [assignSubjectId, setAssignSubjectId] = useState('')

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  function reload() {
    return Promise.all([
      api.get<Teacher[]>('/admin/teachers'),
      api.get<Section[]>('/admin/sections'),
      api.get<Subject[]>('/admin/subjects').catch(() => [] as Subject[]),
    ])
      .then(([t, s, sub]) => {
        setTeachers(t)
        setSections(s)
        setSubjects(sub || [])
        if (t.length > 0 && !assignTeacherId) setAssignTeacherId(t[0].id)
        if (s.length > 0 && !assignSectionId) setAssignSectionId(s[0].id)
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load teachers.'))
  }

  useEffect(() => {
    reload().finally(() => setLoading(false))
  }, [])

  // Auto-generate username suggestion based on full name
  function handleNameChange(val: string) {
    setFullName(val)
    if (!username || username === fullName.toLowerCase().replace(/\s+/g, '.')) {
      setUsername(val.toLowerCase().trim().replace(/[^a-z0-9]/g, '.'))
    }
  }

  function generateStrongPassword() {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%'
    let gen = ''
    for (let i = 0; i < 10; i++) {
      gen += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    setPassword(gen)
    setShowPassword(true)
    showToast('Generated secure temporary password', 'info')
  }

  async function handleCreateTeacher(e: FormEvent) {
    e.preventDefault()
    if (!fullName.trim() || !username.trim() || !password) {
      showToast('Please complete all required fields.', 'error')
      return
    }

    setCreating(true)
    try {
      await api.post('/admin/teachers', {
        username: username.trim(),
        password,
        full_name: fullName.trim(),
        email: email.trim() || null,
      })
      
      const createdName = fullName.trim()
      setUsername('')
      setPassword('')
      setFullName('')
      setEmail('')
      showToast(`Teacher account created for "${createdName}"!`, 'success')
      await reload()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to create teacher.', 'error')
    } finally {
      setCreating(false)
    }
  }

  async function handleAssign(e: FormEvent) {
    e.preventDefault()
    if (!assignTeacherId || !assignSectionId) {
      showToast('Please select both a teacher and a section.', 'error')
      return
    }

    setAssigning(true)
    try {
      await api.post('/admin/teacher-assignments', {
        teacher_id: assignTeacherId,
        section_id: assignSectionId,
        subject_id: assignSubjectId || null,
      })
      showToast('Teacher successfully assigned!', 'success')
      setAssignSubjectId('')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to assign teacher.', 'error')
    } finally {
      setAssigning(false)
    }
  }

  async function toggleActive(teacher: Teacher) {
    const nextState = !teacher.is_active
    const ok = await confirm({
      title: nextState ? 'Reactivate Faculty Account?' : 'Deactivate Faculty Account?',
      message: nextState
        ? `${teacher.full_name} will immediately regain system access and grading abilities.`
        : `${teacher.full_name} will be blocked from signing in or submitting student marks.`,
      confirmLabel: nextState ? 'Reactivate' : 'Deactivate Account',
      danger: !nextState,
    })
    if (!ok) return

    try {
      await api.patch(`/admin/teachers/${teacher.id}/status?is_active=${nextState}`)
      showToast(`${teacher.full_name} is now ${nextState ? 'active' : 'inactive'}.`, 'success')
      await reload()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update teacher status.', 'error')
    }
  }

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text)
    setCopiedUser(id)
    showToast(`Copied "${text}" to clipboard!`, 'info')
    setTimeout(() => setCopiedUser(null), 2000)
  }

  // Filtered teachers
  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      const matchesSearch =
        t.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.email && t.email.toLowerCase().includes(searchQuery.toLowerCase()))

      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'ACTIVE'
          ? t.is_active
          : !t.is_active

      return matchesSearch && matchesStatus
    })
  }, [teachers, searchQuery, statusFilter])

  const stats = useMemo(() => {
    const total = teachers.length
    const active = teachers.filter((t) => t.is_active).length
    const inactive = total - active
    return { total, active, inactive, sections: sections.length }
  }, [teachers, sections])

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Faculty & Teachers" subtitle="Manage faculty records, access control, and class assignments." />
        <SkeletonCards count={4} />
        <SkeletonRows count={5} />
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Faculty Management"
        subtitle="Manage teaching staff credentials, permissions, and classroom assignments."
        action={
          <button
            onClick={() => reload()}
            className="btn-secondary !py-2 !px-3.5 text-xs"
            title="Refresh list"
          >
            <RefreshCw size={14} className="text-textMuted" />
            <span>Refresh</span>
          </button>
        }
      />

      {error && <ErrorNotice message={error} />}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-5 border-l-4 border-l-primary flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primaryLight shadow-glow">
            <Users size={22} />
          </div>
          <div>
            <div className="text-2xl font-black text-white">{stats.total}</div>
            <div className="text-xs text-textMuted font-medium mt-0.5">Total Faculty</div>
          </div>
        </div>

        <div className="card p-5 border-l-4 border-l-emerald-500 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
            <CheckCircle2 size={22} />
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-400">{stats.active}</div>
            <div className="text-xs text-textMuted font-medium mt-0.5">Active Staff</div>
          </div>
        </div>

        <div className="card p-5 border-l-4 border-l-rose-500 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-400">
            <XCircle size={22} />
          </div>
          <div>
            <div className="text-2xl font-black text-rose-400">{stats.inactive}</div>
            <div className="text-xs text-textMuted font-medium mt-0.5">Inactive</div>
          </div>
        </div>

        <div className="card p-5 border-l-4 border-l-amber-500 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-400 shadow-glowGold">
            <Layers size={22} />
          </div>
          <div>
            <div className="text-2xl font-black text-amber-400">{stats.sections}</div>
            <div className="text-xs text-textMuted font-medium mt-0.5">Class Sections</div>
          </div>
        </div>
      </div>

      {/* Creation & Assignment Forms */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Add Teacher Card */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-7 card relative overflow-hidden"
        >
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-border">
            <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center text-primaryLight">
              <UserPlus size={18} />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-white">Add New Teacher</h3>
              <p className="text-xs text-textMuted">Create login credentials for school staff</p>
            </div>
          </div>

          <form onSubmit={handleCreateTeacher} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name *</label>
                <div className="relative">
                  <input
                    className="input pl-10"
                    placeholder="e.g. Dr. Ramesh Kumar"
                    value={fullName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    required
                  />
                  <Users size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textDim" />
                </div>
              </div>

              <div>
                <label className="label">Username *</label>
                <div className="relative">
                  <input
                    className="input pl-10"
                    placeholder="e.g. ramesh.kumar"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                  <AtSign size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textDim" />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label !mb-0">Temporary Password *</label>
                  <button
                    type="button"
                    onClick={generateStrongPassword}
                    className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium"
                  >
                    <Sparkles size={11} /> Auto-generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    className="input pl-10 pr-10"
                    placeholder="Set secure password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textDim" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-textDim hover:text-textMuted"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="label">Email Address (Optional)</label>
                <div className="relative">
                  <input
                    className="input pl-10"
                    placeholder="e.g. ramesh@tagore.edu"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textDim" />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={creating}
                className="btn-gold w-full !py-3 shadow-glowGold"
              >
                {creating ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Creating Faculty Account…</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={17} />
                    <span>Create Faculty Account</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.section>

        {/* Section Assignment Card */}
        <motion.section
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-5 card relative overflow-hidden flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-border">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
                <Link2 size={18} />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-white">Classroom Assignment</h3>
                <p className="text-xs text-textMuted">Authorize teacher for specific sections</p>
              </div>
            </div>

            <form onSubmit={handleAssign} className="space-y-4">
              <div>
                <label className="label">Select Faculty Member</label>
                <select
                  className="input cursor-pointer"
                  value={assignTeacherId}
                  onChange={(e) => setAssignTeacherId(e.target.value)}
                  required
                >
                  {teachers.length === 0 && <option value="">No teachers available</option>}
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                      {t.full_name} ({t.username}) {!t.is_active ? '• Inactive' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Target Class & Section</label>
                <select
                  className="input cursor-pointer"
                  value={assignSectionId}
                  onChange={(e) => setAssignSectionId(e.target.value)}
                  required
                >
                  {sections.length === 0 && <option value="">No sections available</option>}
                  {sections.map((s) => (
                    <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                      Section {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Subject (Optional)</label>
                <select
                  className="input cursor-pointer"
                  value={assignSubjectId}
                  onChange={(e) => setAssignSubjectId(e.target.value)}
                >
                  <option value="" className="bg-slate-900 text-white">All Subjects (Section Wide)</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id} className="bg-slate-900 text-white">
                      {sub.name} {sub.code ? `(${sub.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={assigning || teachers.length === 0 || sections.length === 0}
                  className="btn-primary w-full !py-3"
                >
                  {assigning ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      <span>Assigning…</span>
                    </>
                  ) : (
                    <>
                      <UserCheck size={17} />
                      <span>Assign Teacher to Section</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </motion.section>
      </div>

      {/* Teachers Directory */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
              <span>Faculty Directory</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-textMuted font-sans">
                {filteredTeachers.length}
              </span>
            </h3>
            <p className="text-xs text-textMuted mt-0.5">All registered staff members and their active status</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative w-full sm:w-64">
              <input
                className="input pl-9 pr-4 py-2 text-xs"
                placeholder="Search faculty name or username…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-textDim" />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center p-1 bg-surface rounded-xl border border-border">
              {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                    statusFilter === filter
                      ? 'bg-primary text-white shadow-glow'
                      : 'text-textMuted hover:text-white'
                  }`}
                >
                  {filter === 'ALL' ? 'All' : filter === 'ACTIVE' ? 'Active' : 'Inactive'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Directory List */}
        {filteredTeachers.length === 0 ? (
          <EmptyState
            message={searchQuery ? `No faculty members matched "${searchQuery}".` : 'No teachers found in the directory.'}
            icon={Users}
          />
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {filteredTeachers.map((t, idx) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2, delay: idx * 0.03 }}
                  className="card p-5 flex flex-col justify-between group hover:border-primary/50 relative overflow-hidden"
                >
                  {/* Glowing subtle top bar */}
                  <div
                    className={`absolute top-0 left-0 right-0 h-1 ${
                      t.is_active ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-rose-500/50'
                    }`}
                  />

                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center text-sm font-bold shadow-innerGlass ${
                            t.is_active
                              ? 'bg-gradient-to-br from-indigo-500/20 to-primary/30 text-primaryLight border border-primary/30'
                              : 'bg-slate-800 text-slate-400 border border-border'
                          }`}
                        >
                          {t.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-semibold text-white text-sm truncate group-hover:text-primaryLight transition-colors">
                            {t.full_name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs text-textMuted font-mono">@{t.username}</span>
                            <button
                              onClick={() => copyToClipboard(t.username, t.id)}
                              className="text-textDim hover:text-white transition-colors"
                              title="Copy username"
                            >
                              {copiedUser === t.id ? (
                                <Check size={12} className="text-emerald-400" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`pill text-[10px] ${
                          t.is_active ? 'pill-success' : 'pill-danger'
                        }`}
                      >
                        {t.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {t.email ? (
                      <div className="flex items-center gap-2 text-xs text-textMuted px-3 py-2 rounded-xl bg-slate-900/60 border border-border/50 mb-4">
                        <Mail size={13} className="text-textDim flex-shrink-0" />
                        <span className="truncate">{t.email}</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-textDim italic px-3 py-1.5 mb-4">
                        No email address provided
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                    <span className="text-[11px] text-textDim flex items-center gap-1">
                      <Shield size={12} /> Faculty Role
                    </span>
                    <button
                      onClick={() => toggleActive(t)}
                      className={`text-xs font-semibold px-3 py-1 rounded-lg transition-all ${
                        t.is_active
                          ? 'text-rose-400 hover:bg-rose-500/10 active:scale-95'
                          : 'text-emerald-400 hover:bg-emerald-500/10 active:scale-95'
                      }`}
                    >
                      {t.is_active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  )
}

