import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogIn, Sun, Moon, Sparkles, User, KeyRound, ShieldAlert, GraduationCap, MapPin, BookOpen } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { ApiError } from '../services/api'

const fadeUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }
const stagger = { visible: { transition: { staggerChildren: 0.08 } } }

export default function Login() {
  const { login } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const role = await login(username.trim(), password.trim())
      navigate(`/${role.toLowerCase()}`)
    } catch (err) {
      if (err instanceof ApiError) setError(err.message)
      else setError('Invalid credentials. Please verify your Name / Roll Number and Date of Birth.')
    } finally {
      setLoading(false)
    }
  }

  function fillSampleStudent(u: string, p: string) {
    setUsername(u)
    setPassword(p)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 relative overflow-hidden transition-colors duration-300">
      {/* Decorative animated background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-indigo-500/10 dark:bg-indigo-500/5 blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-amber-500/10 dark:bg-amber-500/5 blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-purple-500/5 dark:bg-purple-500/3 blur-3xl" />
      </div>

      {/* Top Bar Theme Toggle */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="absolute top-5 right-5 z-20"
      >
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-white/10 text-xs font-semibold shadow-sm hover:border-indigo-500/50 hover:shadow-md transition-all text-slate-800 dark:text-white"
        >
          {theme === 'dark' ? (
            <><Sun size={15} className="text-amber-400" /><span>Day Mode</span></>
          ) : (
            <><Moon size={15} className="text-indigo-600" /><span>Night Mode</span></>
          )}
        </button>
      </motion.div>

      <motion.div
        variants={stagger}
        initial="hidden"
        animate="visible"
        className="w-full max-w-md space-y-6 relative z-10"
      >
        {/* Brand Header with School Identity */}
        <motion.div variants={fadeUp} className="text-center space-y-3">
          {/* Animated Logo */}
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.1 }}
            className="w-24 h-24 mx-auto mb-3 rounded-2xl p-1.5 bg-white dark:bg-slate-800 shadow-lg border border-slate-200 dark:border-white/10 flex items-center justify-center relative"
          >
            <img src="/tagore-logo.png" alt="Tagore Matric Hr. Sec. School Logo" className="w-full h-full object-contain rounded-xl" />
            {/* Glow ring */}
            <div className="absolute inset-0 rounded-2xl border-2 border-amber-400/30 animate-pulse" />
          </motion.div>

          <motion.div variants={fadeUp} className="space-y-1">
            <div className="text-amber-600 dark:text-amber-400 text-[11px] tracking-[0.3em] uppercase font-extrabold">
              Tagore Matric Hr. Sec. School
            </div>
            <h1 className="text-2xl sm:text-3xl text-slate-900 dark:text-white font-display font-extrabold tracking-tight leading-tight">
              Academic Performance
              <span className="block text-indigo-600 dark:text-primaryLight">Portal</span>
            </h1>
          </motion.div>

          {/* School Info Pills */}
          <motion.div variants={fadeUp} className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[10px] font-bold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10">
              <MapPin size={10} />
              Deviyakurichi, Salem
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[10px] font-bold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10">
              <BookOpen size={10} />
              Tamil Nadu State Board
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20">
              <GraduationCap size={10} />
              KG to XII
            </span>
          </motion.div>
        </motion.div>

        {/* Login Form Card */}
        <motion.form
          variants={fadeUp}
          onSubmit={handleSubmit}
          className="card bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-white/10 shadow-xl p-7 space-y-5 rounded-2xl"
        >
          <div>
            <label className="label text-slate-700 dark:text-slate-300 font-bold" htmlFor="username">
              Name / Roll Number
            </label>
            <div className="relative">
              <input
                id="username"
                className="input pl-10 bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. SASHMITHA V (CS) or 1029"
                autoComplete="username"
                required
              />
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div>
            <label className="label text-slate-700 dark:text-slate-300 font-bold" htmlFor="password">
              Password / Date of Birth
            </label>
            <div className="relative">
              <input
                id="password"
                type="password"
                className="input pl-10 bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Students: DD-MM-YYYY (e.g. 10-04-2011)"
                autoComplete="current-password"
                required
              />
              <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 rounded-xl p-3 flex items-start gap-2"
            >
              <ShieldAlert size={16} className="flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </motion.div>
          )}

          <motion.button
            type="submit"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="btn-primary w-full !py-3 font-bold shadow-glow text-sm flex items-center justify-center gap-2 rounded-xl"
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Signing in…
              </span>
            ) : (
              <>
                <LogIn size={17} strokeWidth={2.25} />
                <span>Sign In to Portal</span>
              </>
            )}
          </motion.button>

          {/* Student Login Instructions */}
          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2 text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs text-indigo-600 dark:text-primaryLight font-bold">
              <Sparkles size={13} />
              <span>Student Login Instructions</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-700 dark:text-slate-300">Username:</strong> Your <strong>Full Name</strong> or <strong>Roll Number</strong><br />
              <span className="text-slate-400 dark:text-slate-500">e.g.</span> <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-indigo-600 dark:text-primaryLight text-[10px]">SASHMITHA V (CS)</code> or <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-indigo-600 dark:text-primaryLight text-[10px]">1029</code><br />
              <strong className="text-slate-700 dark:text-slate-300">Password:</strong> Date of Birth → <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-indigo-600 dark:text-primaryLight text-[10px]">DD-MM-YYYY</code>
            </p>
          </div>
        </motion.form>

        {/* Quick Fill Test Logins */}
        <motion.div variants={fadeUp} className="card bg-white/60 dark:bg-slate-900/60 backdrop-blur-sm border border-slate-200 dark:border-white/10 p-4 space-y-2 rounded-2xl">
          <div className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider text-center">
            Quick Fill Test Logins
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => fillSampleStudent('SASHMITHA V (CS)', '10-04-2011')}
              className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 hover:border-indigo-400 dark:hover:border-indigo-500/50 text-left transition-all hover:shadow-md"
            >
              <div className="font-bold text-slate-900 dark:text-white truncate">SASHMITHA V (CS)</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">Roll 1029 · DOB 10-04-2011</div>
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => fillSampleStudent('AGALYA C', '31-05-2011')}
              className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 hover:border-indigo-400 dark:hover:border-indigo-500/50 text-left transition-all hover:shadow-md"
            >
              <div className="font-bold text-slate-900 dark:text-white truncate">AGALYA C</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">Roll 1001 · DOB 31-05-2011</div>
            </motion.button>
          </div>
        </motion.div>

        {/* Footer */}
        <motion.div variants={fadeUp} className="text-center text-[10px] text-slate-400 dark:text-slate-600 space-y-0.5 pb-4">
          <div>Tagore Matric Hr. Sec. School · Deviyakurichi, Attur Taluk, Salem District</div>
          <div>Tamil Nadu State Board · Unified Academic Portal v1.0</div>
        </motion.div>
      </motion.div>
    </div>
  )
}
