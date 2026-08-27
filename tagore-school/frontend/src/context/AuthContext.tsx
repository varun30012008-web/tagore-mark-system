import React, { createContext, useContext, useState, useCallback } from 'react'
import { api, setSession, clearSession, getAccessToken, getRole, getRefreshToken } from '../services/api'
import type { Role } from '../types'

interface AuthContextValue {
  role: Role | null
  isAuthenticated: boolean
  mustChangePassword: boolean
  login: (username: string, password: string) => Promise<Role>
  logout: () => Promise<void>
  clearMustChangePassword: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role | null>((getRole() as Role) || null)
  const [mustChangePassword, setMustChangePassword] = useState(false)

  const login = useCallback(async (username: string, password: string) => {
    const data = await api.post<{ access_token: string; refresh_token: string; role: Role; must_change_password: boolean }>(
      '/auth/login',
      { username, password },
      { skipAuth: true }
    )
    setSession(data.access_token, data.refresh_token, data.role)
    setRole(data.role)
    setMustChangePassword(!!data.must_change_password)
    return data.role
  }, [])

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken()
    try {
      if (refreshToken) {
        await api.post('/auth/logout', { refresh_token: refreshToken }, { skipAuth: true })
      }
    } catch {
      // best-effort; clear local session regardless
    }
    clearSession()
    setRole(null)
  }, [])

  const clearMustChangePassword = useCallback(() => setMustChangePassword(false), [])

  const value: AuthContextValue = {
    role,
    isAuthenticated: !!getAccessToken() && !!role,
    mustChangePassword,
    login,
    logout,
    clearMustChangePassword,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
