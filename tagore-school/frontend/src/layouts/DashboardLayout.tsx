import { useState } from 'react'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, BookOpen, Trophy, TrendingUp, Sparkles,
  Upload, History, BarChart3, GraduationCap, Users, UserSquare2,
  KeyRound, LogOut, School, ShieldCheck, ChevronRight, Sun, Moon
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import ChangePasswordModal from '../components/ChangePasswordModal'

const NAV: Record<string, { to: string; label: string; icon: React.ElementType }[]> = {
  STUDENT: [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/student/exams', label: 'My Exams', icon: BookOpen },
    { to: '/student/leaderboard', label: 'Leaderboard', icon: Trophy },
    { to: '/student/performance', label: 'Performance', icon: TrendingUp },
    { to: '/student/prediction', label: 'AI Prediction', icon: Sparkles },
  ],
  TEACHER: [
    { to: '/teacher', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/teacher/upload', label: 'Upload Marks', icon: Upload },
    { to: '/teacher/history', label: 'Upload History', icon: History },
    { to: '/teacher/analytics', label: 'Class Analytics', icon: BarChart3 },
  ],
  ADMIN: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/academics', label: 'Academic Setup', icon: GraduationCap },
    { to: '/admin/teachers', label: 'Teachers', icon: UserSquare2 },
    { to: '/admin/students', label: 'Students', icon: Users },
  ],
}

const ROLE_LABEL: Record<string, string> = {
  STUDENT: 'Student',
  TEACHER: 'Faculty / Teacher',
  ADMIN: 'System Administrator',
}

export default function DashboardLayout() {
  const { role, logout, mustChangePassword, clearMustChangePassword } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [showChangePassword, setShowChangePassword] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const links = (role && NAV[role]) ? NAV[role] : []

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row relative overflow-x-hidden transition-colors duration-300">
      {mustChangePassword && (
        <ChangePasswordModal forced onDone={clearMustChangePassword} />
      )}
      {showChangePassword && !mustChangePassword && (
        <ChangePasswordModal onDone={() => setShowChangePassword(false)} />
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-72 bg-white dark:bg-[#090D16] border-r border-slate-200 dark:border-white/10 flex-shrink-0 flex-col z-20 transition-colors shadow-sm dark:shadow-none">
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full p-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 flex items-center justify-center flex-shrink-0 shadow-sm">
              <img src="/tagore-logo.png" alt="Tagore School Logo" className="w-full h-full object-contain rounded-full" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold tracking-wider uppercase text-amber-500 block leading-tight">Tagore Matric HSS</span>
              <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate tracking-tight">Performance Portal</div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Main Navigation</div>
          {links.map((link) => {
            const Icon = link.icon
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === `/${role?.toLowerCase()}`}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-primary/20 text-indigo-600 dark:text-primaryLight border border-indigo-200 dark:border-primary/40 font-bold shadow-sm dark:shadow-glow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={18}
                      strokeWidth={isActive ? 2.25 : 1.75}
                      className={`transition-transform duration-200 group-hover:scale-110 ${
                        isActive ? 'text-indigo-600 dark:text-primaryLight' : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                      }`}
                    />
                    <span className="flex-1">{link.label}</span>
                    {isActive && (
                      <ChevronRight size={14} className="text-indigo-600 dark:text-primaryLight animate-pulse" />
                    )}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Theme Switcher & User Card */}
        <div className="p-3 m-3 space-y-3">
          {/* Day / Night Toggle Pill */}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 text-xs font-semibold transition-all hover:border-primary/50"
          >
            <div className="flex items-center gap-2">
              {theme === 'dark' ? (
                <Moon size={15} className="text-indigo-400" />
              ) : (
                <Sun size={15} className="text-amber-500" />
              )}
              <span className="text-slate-800 dark:text-white">
                {theme === 'dark' ? 'Night Mode' : 'Day Mode'}
              </span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-indigo-600 dark:text-primaryLight font-bold">
              {theme === 'dark' ? 'Dark 🌙' : 'Light ☀️'}
            </span>
          </button>

          {/* User Card */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
            <div className="flex items-center gap-3 mb-2.5 pb-2.5 border-b border-slate-200 dark:border-white/10">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-bold flex items-center justify-center text-xs shadow-glowGold flex-shrink-0">
                {role?.[0] ?? 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1">
                  {role ? ROLE_LABEL[role] : ''}
                  {role === 'ADMIN' && <ShieldCheck size={13} className="text-amber-500" />}
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Online &amp; Verified
                </div>
              </div>
            </div>

            <div className="space-y-0.5">
              <button
                onClick={() => setShowChangePassword(true)}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/5 rounded-lg transition-all"
              >
                <KeyRound size={13} strokeWidth={1.75} />
                <span>Change password</span>
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-all font-medium"
              >
                <LogOut size={13} strokeWidth={1.75} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white/95 dark:bg-slate-950/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/10 sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full p-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 flex items-center justify-center">
            <img src="/tagore-logo.png" alt="Tagore School Logo" className="w-full h-full object-contain rounded-full" />
          </div>
          <div>
            <div className="text-[9px] font-bold text-amber-500 uppercase tracking-wider">Tagore Matric HSS</div>
            <div className="font-display font-semibold text-xs text-slate-900 dark:text-white">Performance Portal</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun size={17} className="text-amber-400" /> : <Moon size={17} className="text-indigo-600" />}
          </button>
          <button
            onClick={() => setShowChangePassword(true)}
            aria-label="Change password"
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <KeyRound size={17} strokeWidth={1.75} />
          </button>
          <button
            onClick={handleLogout}
            aria-label="Sign out"
            className="p-2 text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <LogOut size={17} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        <AnimatePresence mode="wait">
          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto"
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-950/95 backdrop-blur-2xl border-t border-slate-200 dark:border-white/10 flex justify-around items-center py-2.5 z-30">
        {links.map((link) => {
          const Icon = link.icon
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === `/${role?.toLowerCase()}`}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-3 py-1 text-[11px] font-medium transition-all ${
                  isActive ? 'text-indigo-600 dark:text-primaryLight scale-105 font-bold' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon size={18} strokeWidth={2} />
              <span className="leading-none">{link.label.split(' ')[0]}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}

