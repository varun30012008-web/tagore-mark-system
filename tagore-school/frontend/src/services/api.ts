const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

const ACCESS_KEY = 'tagore_access_token'
const REFRESH_KEY = 'tagore_refresh_token'
const ROLE_KEY = 'tagore_role'

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY)
}
export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY)
}
export function getRole() {
  return localStorage.getItem(ROLE_KEY)
}
export function setSession(accessToken: string, refreshToken: string, role: string) {
  localStorage.setItem(ACCESS_KEY, accessToken)
  localStorage.setItem(REFRESH_KEY, refreshToken)
  localStorage.setItem(ROLE_KEY, role)
}
export function setAccessToken(token: string) {
  localStorage.setItem(ACCESS_KEY, token)
}
export function setRefreshToken(token: string) {
  localStorage.setItem(REFRESH_KEY, token)
}
export function clearSession() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(ROLE_KEY)
}

class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false
  const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  })
  if (!res.ok) return false
  const data = await res.json()
  setAccessToken(data.access_token)
  // Refresh tokens rotate server-side (single-use) — the old one is now
  // revoked, so we must persist the new one or the next refresh will fail.
  if (data.refresh_token) setRefreshToken(data.refresh_token)
  return true
}

interface RequestOptions {
  method?: string
  body?: any
  isForm?: boolean
  skipAuth?: boolean
}

async function request<T>(path: string, options: RequestOptions = {}, isRetry = false): Promise<T> {
  const { method = 'GET', body, isForm = false, skipAuth = false } = options

  const headers: Record<string, string> = {}
  if (!isForm) headers['Content-Type'] = 'application/json'

  if (!skipAuth) {
    const token = getAccessToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    })

    if (res.status === 401 && !skipAuth && !isRetry) {
      const refreshed = await tryRefresh()
      if (refreshed) return request<T>(path, options, true)
      clearSession()
      window.location.href = '/login'
      throw new ApiError('Session expired', 401)
    }

    if (!res.ok) {
      let detail = 'Something went wrong. Please try again.'
      try {
        const data = await res.json()
        detail = data.detail || detail
      } catch {
        // ignore parse failure
      }
      throw new ApiError(typeof detail === 'string' ? detail : JSON.stringify(detail), res.status)
    }

    if (res.status === 204) return undefined as unknown as T
    return res.json()
  } catch (err) {
    if (err instanceof ApiError) throw err
    throw new ApiError('Network error: Unable to connect to backend server. Please verify the backend is running at http://localhost:8000.', 0)
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: any, opts: Partial<RequestOptions> = {}) =>
    request<T>(path, { method: 'POST', body, ...opts }),
  patch: <T>(path: string, body?: any) => request<T>(path, { method: 'PATCH', body }),
}

/**
 * Uploads a FormData payload via XHR (not fetch) specifically so we can
 * report real upload progress — used by the Excel upload screen's progress
 * bar. Automatically attaches the current access token.
 */
export function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}${path}`)
    const token = getAccessToken()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }

    xhr.onload = () => {
      let data: any = null
      try { data = JSON.parse(xhr.responseText) } catch { /* non-JSON response */ }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as T)
      } else {
        reject(new ApiError(data?.detail || 'Upload failed.', xhr.status))
      }
    }
    xhr.onerror = () => reject(new ApiError('Network error during upload. Please ensure the backend server is running and reachable at http://localhost:8000.', 0))
    xhr.send(formData)
  })
}

export async function downloadFile(path: string, defaultFilename = 'download.xlsx') {
  const token = getAccessToken()
  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API_BASE_URL}${path}`, { headers })
  if (!res.ok) throw new ApiError('Failed to download file.', res.status)

  const blob = await res.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = defaultFilename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

export { ApiError }

