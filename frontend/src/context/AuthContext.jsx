import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { API_URL } from '../utils/formatters.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    () => localStorage.getItem('medexplain_token') || ''
  )
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('medexplain_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [profiles, setProfiles] = useState([])
  const [activeProfileId, setActiveProfileId] = useState('')
  const [profileError, setProfileError] = useState('')

  const [savedReports, setSavedReports] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')

  // Session reports allow unauthenticated users (or image/scanned PDF fallbacks)
  // to open /reports/:id immediately after upload.
  const [sessionReports, setSessionReports] = useState({})
  const [profileRevision, setProfileRevision] = useState(0)

  const [language, setLanguage] = useState('en')
  const [trendNote, setTrendNote] = useState('')

  const clearProfileScopedState = useCallback(() => {
    setSessionReports({})
    setTrendNote('')
    setReportsError('')
    setProfileRevision((n) => n + 1)
  }, [])

  const logout = useCallback(() => {
    clearProfileScopedState()
    setToken('')
    setUser(null)
    setProfiles([])
    setActiveProfileId('')
    setSavedReports([])
    setProfileError('')
    localStorage.removeItem('medexplain_token')
    localStorage.removeItem('medexplain_user')
  }, [clearProfileScopedState])

  const fetchProfiles = useCallback(
    async (authToken) => {
      if (!authToken) return
      try {
        const res = await fetch(`${API_URL}/profiles`, {
          headers: { Authorization: `Bearer ${authToken}` },
        })
        if (res.status === 401) {
          logout()
          return
        }
        const data = await res.json().catch(() => null)
        if (!res.ok) {
          setProfileError(
            data?.detail || `Failed to load profiles (${res.status}).`
          )
          return
        }
        if (Array.isArray(data?.profiles)) {
          setProfileError('')
          setProfiles(data.profiles)
          setActiveProfileId((prev) =>
            data.profiles.some((p) => p.id === prev)
              ? prev
              : data.profiles[0]?.id || ''
          )
        }
      } catch {
        setProfileError('Unable to load family profiles right now.')
      }
    },
    [logout]
  )

  const fetchReports = useCallback(async (authToken, profileId) => {
    if (!authToken || !profileId) {
      setSavedReports([])
      return
    }
    setHistoryLoading(true)
    setReportsError('')
    try {
      const params = new URLSearchParams({ profile_id: profileId })
      const res = await fetch(`${API_URL}/reports?${params}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setReportsError(
          data?.detail || `Failed to load saved reports (${res.status}).`
        )
        return
      }
      if (Array.isArray(data?.reports)) {
        setSavedReports(data.reports)
      }
    } catch {
      setReportsError('Unable to load saved reports right now.')
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) {
      fetchProfiles(token)
    }
  }, [token, fetchProfiles])

  useEffect(() => {
    if (token && activeProfileId) {
      fetchReports(token, activeProfileId)
    } else {
      setSavedReports([])
    }
  }, [token, activeProfileId, fetchReports])

  const completeAuth = useCallback(
    (payload) => {
      clearProfileScopedState()
      setToken(payload.token)
      setUser(payload.user)
      localStorage.setItem('medexplain_token', payload.token)
      localStorage.setItem('medexplain_user', JSON.stringify(payload.user))
      const nextProfiles = payload.profiles || []
      setProfiles(nextProfiles)
      setActiveProfileId(nextProfiles[0]?.id || '')
    },
    [clearProfileScopedState]
  )

  const switchProfile = useCallback(
    (nextProfileId) => {
      if (nextProfileId === activeProfileId) return
      clearProfileScopedState()
      setActiveProfileId(nextProfileId)
    },
    [activeProfileId, clearProfileScopedState]
  )

  const createProfile = useCallback(
    async (name, relation = 'Family') => {
      const clean = (name || '').trim()
      if (!clean || !token) return null
      setProfileError('')
      const res = await fetch(`${API_URL}/profiles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: clean, relation }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const msg = data?.detail || 'Could not create profile.'
        setProfileError(msg)
        throw new Error(msg)
      }
      const created = data.profile
      setProfiles((prev) => [...prev, created])
      clearProfileScopedState()
      setActiveProfileId(created.id)
      return created
    },
    [token, clearProfileScopedState]
  )

  const deleteReport = useCallback(
    async (reportId) => {
      if (!token || !reportId) return false
      setReportsError('')
      const res = await fetch(`${API_URL}/reports/${reportId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setReportsError(data?.detail || `Could not delete report (${res.status}).`)
        return false
      }
      setSavedReports((prev) => prev.filter((r) => r.report_id !== reportId))
      setSessionReports((prev) => {
        if (!prev[reportId]) return prev
        const next = { ...prev }
        delete next[reportId]
        return next
      })
      return true
    },
    [token]
  )

  const registerSessionReport = useCallback((report) => {
    const key = report?.report_id || `temp-${Date.now()}`
    setSessionReports((prev) => ({
      ...prev,
      [key]: { ...report, report_id: report?.report_id || null, _routeId: key },
    }))
    return key
  }, [])

  const loadGuestDemoReports = useCallback((demoList) => {
    setSessionReports((prev) => {
      const next = { ...prev }
      for (const r of demoList) {
        next[r.report_id] = { ...r, _routeId: r.report_id }
      }
      return next
    })
  }, [])

  const updateReportInState = useCallback((routeId, updatedReport) => {
    if (!routeId || !updatedReport) return
    setSessionReports((prev) => ({
      ...prev,
      [routeId]: { ...updatedReport, _routeId: routeId },
    }))
    if (updatedReport.report_id) {
      setSavedReports((prev) =>
        prev.map((r) =>
          r.report_id === updatedReport.report_id ? { ...r, ...updatedReport } : r
        )
      )
    }
  }, [])

  const getReportById = useCallback(
    (id) => {
      if (!id) return null
      return (
        sessionReports[id] ||
        savedReports.find((r) => r.report_id === id || r.id === id) ||
        null
      )
    },
    [sessionReports, savedReports]
  )

  const refreshReports = useCallback(() => {
    if (token && activeProfileId) {
      return fetchReports(token, activeProfileId)
    }
    return Promise.resolve()
  }, [token, activeProfileId, fetchReports])

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || null

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        profiles,
        activeProfile,
        activeProfileId,
        profileError,
        setProfileError,
        profileRevision,
        savedReports,
        historyLoading,
        reportsError,
        setReportsError,
        language,
        setLanguage,
        trendNote,
        setTrendNote,
        completeAuth,
        logout,
        switchProfile,
        createProfile,
        deleteReport,
        registerSessionReport,
        loadGuestDemoReports,
        sessionReports,
        updateReportInState,
        getReportById,
        refreshReports,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }
  return ctx
}
