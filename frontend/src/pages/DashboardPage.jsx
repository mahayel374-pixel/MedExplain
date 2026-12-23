import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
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
    historyLoading,
    reportsError,
    switchProfile,
    createProfile,
    deleteReport,
    registerSessionReport,
    refreshReports,
    setTrendNote,
  } = useAuth()

  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const [showAddProfile, setShowAddProfile] = useState(false)
  const [newProfileName, setNewProfileName] = useState('')

  const stats = useMemo(() => {
    let totalParams = 0
    let flaggedCount = 0
    for (const report of savedReports) {
      for (const param of report.parameters || []) {
        totalParams += 1
        const st = normalizeStatus(param.status)
        if (st === 'High' || st === 'Low') flaggedCount += 1
      }
    }
    return {
      totalReports: savedReports.length,
      flaggedCount,
      totalParams,
    }
  }, [savedReports])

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

  const handleUpload = async (event) => {
    event.preventDefault()
    if (!selectedFile) {
      setUploadError('Please choose a medical report file first.')
      return
    }

    setUploading(true)
    setUploadError('')

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (activeProfileId) {
        formData.append('profile_id', activeProfileId)
      }

      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const response = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        headers,
        body: formData,
      })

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
      // profileError is surfaced in context
    }
  }

  return (
    <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 space-y-6">
      {/* Page Title & Guest Banner */}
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
              : 'Upload a report immediately, or sign in to save history and manage family sub-profiles.'}
          </p>
        </div>

        {!user && (
          <Link
            to="/login"
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
          >
            Sign In to Save History
          </Link>
        )}
      </div>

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
      {user && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Active Profile</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 truncate">
              {activeProfile?.name || 'Self'}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Saved Reports</p>
            <p className="mt-1.5 text-2xl font-bold text-teal-700">
              {stats.totalReports}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Out-of-Range Flags
            </p>
            <p className="mt-1.5 text-2xl font-bold text-amber-700">
              {stats.flaggedCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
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
      <div className={`grid gap-6 ${user ? 'lg:grid-cols-12' : ''}`}>
        {/* Quick Upload Card */}
        <section
          className={`rounded-2xl bg-white border border-slate-200 shadow-sm p-6 ${
            user ? 'lg:col-span-5' : ''
          }`}
        >
          <h2 className="text-base font-bold text-slate-900">
            Quick Report Upload
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Personal identifiers are auto-redacted before AI analysis.
            {user && activeProfile ? ` Saves to ${activeProfile.name}.` : ''}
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
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-teal-600">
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
              {uploading ? 'Analyzing report...' : 'Analyze Report'}
            </button>
          </form>
        </section>

        {/* Report History Card */}
        {user && (
          <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Report History
                </h2>
                <p className="text-xs text-slate-500">
                  Saved reports for {activeProfile?.name || 'Self'}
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
            ) : savedReports.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No saved reports yet for {activeProfile?.name || 'this profile'}.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload a digital PDF on the left to create your first summary.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {savedReports.map((report) => {
                  const flags = (report.parameters || []).filter((p) => {
                    const st = normalizeStatus(p.status)
                    return st === 'High' || st === 'Low'
                  }).length
                  return (
                    <div
                      key={report.report_id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3 hover:border-teal-300 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {report.report_type || 'General Lab Report'}
                        </p>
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
                          to={`/reports/${report.report_id}`}
                          className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors"
                        >
                          View Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteReport(report.report_id)}
                          className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Lazy-Loaded Trend Chart */}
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
