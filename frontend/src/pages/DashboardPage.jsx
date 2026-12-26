import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { DEMO_REPORTS } from '../data/demoReports.js'
import { fetchWithRetry } from '../utils/fetchWithRetry.js'
import {
  ACCEPTED_EXTENSIONS,
  API_URL,
  formatFileSize,
  normalizeStatus,
} from '../utils/formatters.js'

const TrendChart = lazy(() => import('../components/TrendChart.jsx'))

export default function DashboardPage() {
  const navigate = useNavigate()
  const {
    token,
    user,
    profiles,
    activeProfile,
    activeProfileId,
    profileError,
    setProfileError,
    savedReports,
    sessionReports,
    historyLoading,
    reportsError,
    switchProfile,
    createProfile,
    deleteReport,
    registerSessionReport,
    loadGuestDemoReports,
    refreshReports,
    setTrendNote,
  } = useAuth()

  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [loadingDemo, setLoadingDemo] = useState(false)
  const [demoMessage, setDemoMessage] = useState('')

  const [showAddProfile, setShowAddProfile] = useState(false)
  const [newProfileName, setNewProfileName] = useState('')

  // Show saved reports when logged in; show session demo reports for guests
  const visibleReports = useMemo(() => {
    if (user) return savedReports
    return Object.values(sessionReports || {}).sort((a, b) =>
      String(b.report_date || '').localeCompare(String(a.report_date || ''))
    )
  }, [user, savedReports, sessionReports])

  const stats = useMemo(() => {
    let totalParams = 0
    let flaggedCount = 0
    for (const report of visibleReports) {
      for (const param of report.parameters || []) {
        totalParams += 1
        const st = normalizeStatus(param.status)
        if (st === 'High' || st === 'Low') flaggedCount += 1
      }
    }
    return {
      totalReports: visibleReports.length,
      flaggedCount,
      totalParams,
    }
  }, [visibleReports])

  const validateAndSelectFile = (file) => {
    if (!file) return
    const lowerName = file.name.toLowerCase()
    const isValid = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    if (!isValid) {
      setUploadError('Please select a PDF, JPG, JPEG, or PNG file.')
      setSelectedFile(null)
      return
    }
    setUploadError('')
    setSelectedFile(file)
  }

  const handleLoadDemoData = async () => {
    setLoadingDemo(true)
    setDemoMessage('')
    setUploadError('')

    try {
      if (user && token && activeProfileId) {
        const params = new URLSearchParams({ profile_id: activeProfileId })
        const res = await fetchWithRetry(
          `${API_URL}/reports/demo?${params}`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          },
          { onRetry: (msg) => setDemoMessage(msg) }
        )
        const data = await res.json().catch(() => null)
        if (!res.ok) {
          throw new Error(
            data?.detail || `Could not seed demo reports (${res.status}).`
          )
        }
        await refreshReports()
        setDemoMessage(
          `Loaded 2 sample lab reports (June & December 2026) for ${activeProfile?.name || 'Self'}. Check the History & Trend Chart below!`
        )
      } else {
        loadGuestDemoReports(DEMO_REPORTS)
        setDemoMessage(
          'Loaded 2 sample lab reports (June & December 2026) for guest preview. Click "View Details" on either report to test range bars, Telugu mode, and citations!'
        )
      }
    } catch (err) {
      setUploadError(err.message || 'Could not load demo reports.')
    } finally {
      setLoadingDemo(false)
    }
  }

  const handleUpload = async (event) => {
    event.preventDefault()
    if (!selectedFile) {
      setUploadError('Please choose a medical report file first.')
      return
    }

    setUploading(true)
    setUploadStatus('Analyzing report...')
    setUploadError('')
    setDemoMessage('')

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (activeProfileId) {
        formData.append('profile_id', activeProfileId)
      }

      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const response = await fetchWithRetry(
        `${API_URL}/upload`,
        {
          method: 'POST',
          headers,
          body: formData,
        },
        { timeoutMs: 60000, onRetry: (msg) => setUploadStatus(msg) }
      )

      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(
          payload?.detail || `Upload failed with status ${response.status}.`
        )
      }

      const routeId = registerSessionReport(payload)
      setSelectedFile(null)
      if (payload?.saved) {
        await refreshReports()
      }
      navigate(`/reports/${routeId}`)
    } catch (err) {
      setUploadError(
        err.message ||
          `Unable to reach MedExplain API at ${API_URL}. Make sure the backend is running.`
      )
    } finally {
      setUploading(false)
      setUploadStatus('')
    }
  }

  const handleCreateProfile = async (event) => {
    event.preventDefault()
    if (!newProfileName.trim()) return
    try {
      await createProfile(newProfileName, 'Family')
      setNewProfileName('')
      setShowAddProfile(false)
    } catch {
      // profileError surfaced in context
    }
  }

  const showHistoryPanel = Boolean(user) || visibleReports.length > 0

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Patient Dashboard
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
            {user ? `Welcome, ${user.name}` : 'Analyze a Medical Report'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user
              ? 'Manage family profiles, upload new lab reports, and monitor trends over time.'
              : 'Upload a report immediately, load sample demo reports, or sign in to save history.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadDemoData}
            disabled={loadingDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2 text-xs font-semibold text-cyan-900 hover:bg-cyan-100 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loadingDemo ? 'Loading Demo...' : 'Load Demo Data'}
          </button>

          {!user && (
            <Link
              to="/login"
              className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
            >
              Sign In to Save History
            </Link>
          )}
        </div>
      </div>

      {demoMessage && (
        <div
          role="status"
          className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-xs sm:text-sm text-teal-900"
        >
          {demoMessage}
        </div>
      )}

      {/* Family Sub-Profile Switcher */}
      {user && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-2">
              Family Profile
            </span>

            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => switchProfile(profile.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeProfileId === profile.id
                    ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-white'
                }`}
              >
                {profile.name}
              </button>
            ))}

            {showAddProfile ? (
              <form
                onSubmit={handleCreateProfile}
                className="inline-flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="e.g., Amma, Nanna"
                  className="w-36 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs focus:border-teal-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddProfile(false)
                    setNewProfileName('')
                    setProfileError('')
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 px-1 cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddProfile(true)}
                className="rounded-full border border-dashed border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:border-teal-400 hover:text-teal-700 cursor-pointer"
              >
                + Add Profile
              </button>
            )}
          </div>

          {profileError && (
            <p className="mt-2 text-xs text-rose-700">{profileError}</p>
          )}
        </section>
      )}

      {/* Summary Stat Cards */}
      {showHistoryPanel && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm border-t-2 border-t-teal-500">
            <p className="text-xs font-medium text-slate-500">Active Profile</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 truncate">
              {user ? activeProfile?.name || 'Self' : 'Guest Demo'}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm border-t-2 border-t-cyan-500">
            <p className="text-xs font-medium text-slate-500">Reports Loaded</p>
            <p className="mt-1.5 text-2xl font-bold text-teal-700">
              {stats.totalReports}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm border-t-2 border-t-amber-500">
            <p className="text-xs font-medium text-slate-500">
              Out-of-Range Flags
            </p>
            <p className="mt-1.5 text-2xl font-bold text-amber-700">
              {stats.flaggedCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm border-t-2 border-t-slate-400">
            <p className="text-xs font-medium text-slate-500">
              Parameters Tracked
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {stats.totalParams}
            </p>
          </div>
        </section>
      )}

      {/* Quick Upload + Report History Grid */}
      <div className={`grid gap-6 ${showHistoryPanel ? 'lg:grid-cols-12' : ''}`}>
        {/* Quick Upload Card */}
        <section
          className={`rounded-2xl bg-white border border-slate-200 shadow-sm p-6 ${
            showHistoryPanel ? 'lg:col-span-5' : ''
          }`}
        >
          <h2 className="text-base font-bold text-slate-900">
            Quick Report Upload
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Supports digital PDFs, scanned PDFs &amp; JPG/PNG (Groq Vision OCR).
            Personal identifiers are auto-redacted first.
          </p>

          <form onSubmit={handleUpload} className="mt-4 space-y-4">
            <label
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                validateAndSelectFile(e.dataTransfer.files?.[0])
              }}
              className={`block rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-teal-500 bg-teal-50'
                  : 'border-slate-300 bg-slate-50 hover:border-teal-400 hover:bg-slate-100/70'
              }`}
            >
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
                className="sr-only"
              />
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-teal-600 shadow-xs">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                  />
                </svg>
              </div>
              {selectedFile ? (
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatFileSize(selectedFile.size)} &middot; Click to change
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    Click to upload or drag &amp; drop
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    PDF, JPG, JPEG, or PNG (up to 10 MB)
                  </p>
                </div>
              )}
            </label>

            {uploadError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {uploadError}
              </div>
            )}

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {uploading && (
                <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              )}
              {uploading ? uploadStatus || 'Analyzing report...' : 'Analyze Report'}
            </button>
          </form>
        </section>

        {/* Report History Card */}
        {showHistoryPanel && (
          <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Report History
                </h2>
                <p className="text-xs text-slate-500">
                  {user
                    ? `Saved reports for ${activeProfile?.name || 'Self'}`
                    : 'Loaded demo reports (session preview)'}
                </p>
              </div>
            </div>

            {reportsError && (
              <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
                {reportsError}
              </div>
            )}

            {historyLoading ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                Loading saved reports...
              </p>
            ) : visibleReports.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No saved reports yet for {activeProfile?.name || 'this profile'}.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload a report on the left or click{' '}
                  <strong>Load Demo Data</strong> above to preview two sample
                  reports and trends.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {visibleReports.map((report) => {
                  const routeKey = report._routeId || report.report_id
                  const flags = (report.parameters || []).filter((p) => {
                    const st = normalizeStatus(p.status)
                    return st === 'High' || st === 'Low'
                  }).length
                  const isDemo = String(report.report_id || '').startsWith('demo-')
                  return (
                    <div
                      key={routeKey}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3 hover:border-teal-300 hover:bg-white transition-colors"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">
                            {report.report_type || 'General Lab Report'}
                          </p>
                          {isDemo && (
                            <span className="rounded-full bg-cyan-50 border border-cyan-200 px-2 py-0.5 text-[10px] font-semibold text-cyan-800">
                              Demo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {report.report_date ||
                            String(report.created_at || '').slice(0, 10) ||
                            'Date unknown'}{' '}
                          &middot; {(report.parameters || []).length} parameters
                          {flags > 0 ? ` · ${flags} flagged` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/reports/${routeKey}`}
                          className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors"
                        >
                          View Details
                        </Link>
                        {user && report.saved && (
                          <button
                            type="button"
                            onClick={() => deleteReport(report.report_id)}
                            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Lazy-Loaded Trend Chart (authenticated users with saved reports) */}
      {user && activeProfileId && savedReports.length > 0 && (
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 text-center text-sm text-slate-500">
              Loading trend chart...
            </div>
          }
        >
          <TrendChart
            apiUrl={API_URL}
            token={token}
            profileId={activeProfileId}
            reports={savedReports}
            onTrendNoteChange={setTrendNote}
          />
        </Suspense>
      )}
    </main>
  )
}
