import { useEffect, useState, FormEvent, DragEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle,
  XCircle, FileCheck, Layers, Calendar, Sparkles, HelpCircle,
  RefreshCw, Info, ArrowRight
} from 'lucide-react'
import { api, uploadWithProgress, downloadFile, ApiError } from '../../services/api'
import type { AssignedSection, ExcelUploadResult } from '../../types'
import { PageHeader, SkeletonRows, ErrorNotice, EmptyState } from '../../components/Common'
import { useToast } from '../../context/ToastContext'

export default function TeacherUpload() {
  const { showToast } = useToast()

  const [sections, setSections] = useState<AssignedSection[]>([])
  const [sectionId, setSectionId] = useState('')
  const [examName, setExamName] = useState('')
  const [examDate, setExamDate] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ExcelUploadResult | null>(null)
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

  function pickFile(candidate: File | null) {
    if (!candidate) return
    const isExcel = /\.(xlsx|xls)$/i.test(candidate.name)
    if (!isExcel) {
      showToast('Please choose an .xlsx or .xls Excel file.', 'error')
      return
    }
    if (candidate.size > 5 * 1024 * 1024) {
      showToast('File exceeds the 5MB limit.', 'error')
      return
    }
    setFile(candidate)
    showToast(`Loaded "${candidate.name}"`, 'info')
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragActive(false)
    pickFile(e.dataTransfer.files?.[0] ?? null)
  }

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true)
    try {
      await downloadFile('/teacher/template', 'sample_marks_upload_template.xlsx')
      showToast('Downloaded sample Excel template!', 'success')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to download template.', 'error')
    } finally {
      setDownloadingTemplate(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file || !sectionId || !examName.trim()) {
      showToast('Please fill in the exam name, select a section, and attach an Excel file.', 'error')
      return
    }

    setSubmitting(true)
    setProgress(0)
    setError(null)
    setResult(null)

    const formData = new FormData()
    formData.append('section_id', sectionId)
    // Clean exam name from surrounding quotes
    formData.append('exam_name', examName.trim().replace(/^["']+|["']+$/g, ''))
    if (examDate) formData.append('exam_date', examDate)
    formData.append('file', file)

    try {
      const data = await uploadWithProgress<ExcelUploadResult>('/teacher/excel-upload', formData, setProgress)
      setResult(data)
      if (data.status === 'COMPLETED') {
        showToast(`${data.success_count} students imported and marks saved successfully!`, 'success')
      } else if (data.status === 'COMPLETED_WITH_ERRORS') {
        showToast(`Saved ${data.success_count} students with ${data.failure_count} errors. Check details below.`, 'info')
      } else {
        showToast('Upload could not be processed. Review errors below.', 'error')
      }
      setFile(null)
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Upload failed. Please check your Excel format.'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <SkeletonRows />

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Upload Student Marks"
        subtitle="Import student examination records, register new students, and update scores via Excel."
        action={
          <button
            onClick={handleDownloadTemplate}
            disabled={downloadingTemplate}
            className="btn-gold !py-2 !px-4 text-xs font-semibold shadow-glowGold"
          >
            {downloadingTemplate ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
            <span>Download Sample Template (.xlsx)</span>
          </button>
        }
      />

      {error && <ErrorNotice message={error} />}

      {sections.length === 0 ? (
        <EmptyState
          message="You are not currently assigned to any active class section. Please contact your system administrator to assign sections to your account."
          icon={Layers}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Upload Form */}
          <motion.form
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleSubmit}
            className="lg:col-span-7 card space-y-5 relative overflow-hidden"
          >
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200 dark:border-white/10">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-primary/20 flex items-center justify-center text-indigo-600 dark:text-primaryLight">
                <Upload size={18} />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">Upload Assessment Sheet</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Select class section and choose Excel file</p>
              </div>
            </div>

            <div>
              <label className="label text-slate-700 dark:text-slate-300 font-bold">Target Class &amp; Section *</label>
              <div className="relative">
                <select
                  className="input cursor-pointer bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white font-medium"
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  required
                >
                  {sections.map((s) => (
                    <option key={s.section_id} value={s.section_id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      Class {s.class_name} Section {s.section_name} · {s.academic_year} ({s.student_count} enrolled students)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label text-slate-700 dark:text-slate-300 font-bold">Examination Name *</label>
                <input
                  className="input bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="e.g. Quarterly Examination, Unit Test 1"
                  required
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Created automatically if it doesn't exist yet.
                </p>
              </div>

              <div>
                <label className="label text-slate-700 dark:text-slate-300 font-bold">Exam Date (Optional)</label>
                <input
                  type="date"
                  className="input bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label text-slate-700 dark:text-slate-300 font-bold !mb-0">Excel Spreadsheet (.xlsx / .xls) *</label>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  <Download size={11} /> Need sample format?
                </button>
              </div>

              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => document.getElementById('excel-file-input')?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                  dragActive
                    ? 'border-primary bg-indigo-50 dark:bg-primary/10 shadow-glow'
                    : file
                    ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-500/5'
                    : 'border-slate-300 dark:border-white/10 hover:border-indigo-500/50 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                <input
                  id="excel-file-input"
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                />

                {file ? (
                  <div className="flex flex-col items-center justify-center py-2">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                      <FileCheck size={24} />
                    </div>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">{file.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {(file.size / 1024).toFixed(1)} KB · Ready to upload
                    </div>
                    <span className="text-[11px] text-indigo-600 dark:text-primaryLight mt-2 font-semibold hover:underline">
                      Click to choose a different file
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-4">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 mb-2.5">
                      <FileSpreadsheet size={24} />
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      Drag &amp; drop Excel spreadsheet here
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      or click to browse your files (.xlsx / .xls)
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-2 px-1">
                <Info size={13} className="text-slate-400 dark:text-slate-500 flex-shrink-0 mt-0.5" />
                <span>
                  Expected columns: <strong>Roll Number / S.No</strong>, <strong>Student Name</strong>, followed by subject columns.
                </span>
              </div>
            </div>

            {submitting && (
              <div className="space-y-2 pt-2">
                <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-amber-500 transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{progress < 100 ? `Uploading spreadsheet…` : 'Validating rows and saving marks…'}</span>
                  <span className="font-mono">{progress}%</span>
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                className="btn-primary w-full !py-3 font-semibold shadow-glow"
                disabled={submitting || !file}
              >
                {submitting ? (
                  <>
                    <RefreshCw size={17} className="animate-spin" />
                    <span>Processing Marks…</span>
                  </>
                ) : (
                  <>
                    <Upload size={17} />
                    <span>Upload and Process Marks</span>
                  </>
                )}
              </button>
            </div>
          </motion.form>

          {/* Quick Guidance & Results Panel */}
          <div className="lg:col-span-5 space-y-6">
            {/* Guide Card */}
            <div className="card space-y-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-sm">
                <Sparkles size={16} />
                <span>How Excel Upload Works</span>
              </div>

              <ul className="text-xs space-y-2.5 text-slate-600 dark:text-slate-400 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight font-bold text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
                  <span><strong>Automatic Account Creation:</strong> New students will have their portal logins created automatically (Username = Roll Number, Password = Date of Birth in DD-MM-YYYY).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight font-bold text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
                  <span><strong>Flexible Headers:</strong> School titles and short column codes like <em>Tam, Eng, Phy, Che, Mat, Bot/CS, Zoo</em> are auto-mapped.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight font-bold text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
                  <span><strong>Safe Re-uploads:</strong> Uploading marks for the same student and exam updates their records without creating duplicates.</span>
                </li>
              </ul>

              <div className="pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="btn-secondary w-full !py-2 text-xs"
                >
                  <Download size={13} />
                  <span>Download Sample Template</span>
                </button>
              </div>
            </div>

            {/* Upload Result Card */}
            {result && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="card border-l-4 border-l-primary space-y-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    {result.status === 'COMPLETED' ? (
                      <>
                        <CheckCircle2 size={18} className="text-emerald-500" />
                        <span>Upload Successful</span>
                      </>
                    ) : result.status === 'COMPLETED_WITH_ERRORS' ? (
                      <>
                        <AlertTriangle size={18} className="text-amber-500" />
                        <span>Processed with Warnings</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={18} className="text-rose-500" />
                        <span>Upload Failed</span>
                      </>
                    )}
                  </h4>
                  <span
                    className={`pill text-[10px] font-bold ${
                      result.status === 'COMPLETED'
                        ? 'pill-success'
                        : result.status === 'COMPLETED_WITH_ERRORS'
                        ? 'pill-warning'
                        : 'pill-danger'
                    }`}
                  >
                    {result.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center py-2 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-white/10">
                  <div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{result.total_rows}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Total Rows</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{result.success_count}</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">Imported</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-rose-600 dark:text-rose-400">{result.failure_count}</div>
                    <div className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wider">Errors</div>
                  </div>
                </div>

                {result.errors.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10">
                    <div className="text-xs font-bold text-rose-500 flex items-center gap-1.5">
                      <AlertTriangle size={13} />
                      <span>Issues Found in Spreadsheet:</span>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {result.errors.map((e, i) => (
                        <div key={i} className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/20 rounded-lg p-2 flex items-start gap-2">
                          <span className="font-mono text-[10px] bg-rose-200 dark:bg-rose-500/20 px-1.5 py-0.5 rounded text-rose-800 dark:text-rose-300 flex-shrink-0 font-bold">
                            {e.row_number === 0 ? 'File Header' : `Row ${e.row_number}`}
                          </span>
                          <span className="leading-snug">{e.message}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

