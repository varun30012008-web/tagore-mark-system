import { useState, FormEvent } from 'react'
import { api, ApiError } from '../services/api'
import { useToast } from '../context/ToastContext'

export default function ChangePasswordModal({ forced, onDone }: { forced?: boolean; onDone: () => void }) {
  const { showToast } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/account/change-password', { current_password: currentPassword, new_password: newPassword })
      showToast('Password updated successfully.', 'success')
      onDone()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update password.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-white/10 max-w-sm w-full p-6">
        <h3 className="font-display font-bold text-lg mb-1 text-slate-900 dark:text-white">Change password</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
          {forced ? 'For your security, please set a new password before continuing.' : 'Update your account password.'}
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password" className="input bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" placeholder="Current password"
            value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required
          />
          <input
            type="password" className="input bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" placeholder="New password (min 6 characters)"
            value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} required
          />
          <input
            type="password" className="input bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white" placeholder="Confirm new password"
            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={6} required
          />
          {error && (
            <div className="text-rose-700 dark:text-rose-400 text-sm bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2 font-medium">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            {!forced && (
              <button
                type="button"
                onClick={onDone}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
            )}
            <button type="submit" className="btn-gold" disabled={submitting}>
              {submitting ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
