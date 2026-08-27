import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../types'

export default function ProtectedRoute({ allow }: { allow: Role[] }) {
  const { isAuthenticated, role } = useAuth()

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (role && !allow.includes(role)) return <Navigate to={`/${role.toLowerCase()}`} replace />

  return <Outlet />
}
