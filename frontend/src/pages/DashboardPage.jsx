import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DoctorPrepCard from '../components/DoctorPrepCard.jsx'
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

function formatToday() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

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
    language,
    switchProfile,
    createProfile,
    deleteReport,
    registerSessionReport,
    loadGuestDemoReports,
    refreshReports,
    setTrendNote,
    trendNote,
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

  const visibleReports = useMemo(() => {
    if (user) return savedReports
    return Object.values(sessionReports || {}).sort((a, b) =>
      String(b.report_date || '').localeCompare(String(a.report_date || ''))
    )
  }, [user, savedReports, sessionReports])

  const stats = useMemo(() => {
    let withinRange = 0
    let needsVerification = 0
    let uploadedThisMonth = 0
    const now = new Date()
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    for (const report of visibleReports) {
      const dateStr = String(report.created_at || report.report_date || '')
      if (dateStr.startsWith(currentMonthPrefix)) {
        uploadedThisMonth += 1
      }
      for (const param of report.parameters || []) {
        const st = normalizeStatus(param.status)
        if (st === 'Normal') withinRange += 1
        if (st === 'Needs Verification') needsVerification += 1
      }
    }
    return {
      totalReports: visibleReports.length,
      withinRange,
      needsVerification,
      uploadedThisMonth,
    }
  }, [visibleReports])

  const latestReport = visibleReports[0] || null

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
          { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
          { onRetry: (msg) => setDemoMessage(msg) }
        )
        const data = await res.json().catch(() => null)
        if (!res.ok) {
          throw new Error(data?.detail || `Could not seed demo reports (${res.status}).`)
        }
        await refreshReports()
        setDemoMessage(
          `Loaded 2 sample lab reports (June & December 2026) for ${activeProfile?.name || 'Self'}.`
        )
      } else {
        loadGuestDemoReports(DEMO_REPORTS)
        setDemoMessage(
          'Loaded 2 sample lab reports (June & December 2026) for guest preview.'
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
      if (activeProfileId) formData.append('profile_id', activeProfileId)

      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const response = await fetchWithRetry(
        `${API_URL}/upload`,
        { method: 'POST', headers, body: formData },
        { timeoutMs: 60000, onRetry: (msg) => setUploadStatus(msg) }
      )
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.detail || `Upload failed (${response.status}).`)
      }

      const routeId = registerSessionReport(payload)
      setSelectedFile(null)
      if (payload?.saved) await refreshReports()
      navigate(`/reports/${routeId}`)
    } catch (err) {
      setUploadError(err.message || 'Unable to reach the MedExplain API.')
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
      // surfaced via profileError
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            {formatToday()}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            {user ? `Good day, ${user.name}` : 'Health Overview'}
          </h1>
          <p className="text-sm text-[#4A5A6E] mt-1">
            {user
              ? `Viewing records for ${activeProfile?.name || 'Self'}. All personal identifiers are redacted before AI analysis.`
              : 'Upload a report immediately, load sample demo reports, or sign in to save your family history.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadDemoData}
            disabled={loadingDemo}
            className="rounded-xl border border-[#CFE7E3] bg-[#ECF6F4] px-4 py-2 text-xs font-semibold text-[#2A8C82] hover:bg-[#DCF0EC] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loadingDemo ? 'Loading Demo...' : 'Load Demo Data'}
          </button>

          {!user && (
            <Link
              to="/login"
              className="rounded-xl bg-[#2F5D8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#244B70] transition-colors"
            >
              Sign In to Save
            </Link>
          )}
        </div>
      </div>

      {demoMessage && (
        <div
          role="status"
          className="rounded-xl bg-[#ECF6F4] border border-[#CFE7E3] px-4 py-3 text-xs sm:text-sm text-[#1F6A62]"
        >
          {demoMessage}
        </div>
      )}

      {/* Family Profile Switcher */}
      {user && (
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5C6776] mr-2">
              Active Profile
            </span>
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => switchProfile(profile.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeProfileId === profile.id
                    ? 'border-[#2F5D8A] bg-[#2F5D8A] text-white'
                    : 'border-[#E6E1D7] bg-[#F8F6F2] text-[#4A5A6E] hover:border-[#2F5D8A]/50'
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
                  placeholder="Amma, Nanna..."
                  className="w-36 rounded-full border border-[#D9D2C5] bg-white px-3 py-1 text-xs focus:border-[#2F5D8A] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#2F5D8A] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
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
                  className="text-xs text-[#5C6776] px-1 cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddProfile(true)}
                className="rounded-full border border-dashed border-[#C9C1B2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#4A5A6E] hover:border-[#2F5D8A] hover:text-[#2F5D8A] cursor-pointer"
              >
                + Add Profile
              </button>
            )}

            <Link
              to="/family"
              className="ml-auto text-xs font-semibold text-[#2F5D8A] hover:underline"
            >
              Manage Profiles &rarr;
            </Link>
          </div>
          {profileError && (
            <p className="mt-2 text-xs text-rose-700">{profileError}</p>
          )}
        </section>
      )}

      {/* 4 Live Summary Stat Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-white border border-[#E6E1D7] p-5 shadow-xs">
          <p className="text-xs font-medium text-[#5C6776]">Total Reports</p>
          <p className="mt-2 text-3xl font-bold text-[#14263D]">
            {stats.totalReports}
          </p>
          <p className="mt-1 text-[11px] text-[#738091]">
            {user ? `For ${activeProfile?.name || 'Self'}` : 'Session preview'}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E6E1D7] p-5 shadow-xs">
          <p className="text-xs font-medium text-[#5C6776]">
            Parameters Within Range
          </p>
          <p className="mt-2 text-3xl font-bold text-[#2A8C82]">
            {stats.withinRange}
          </p>
          <p className="mt-1 text-[11px] text-[#738091]">
            Checked against lab ranges
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E6E1D7] p-5 shadow-xs">
          <p className="text-xs font-medium text-[#5C6776]">
            Needs Verification
          </p>
          <p className="mt-2 text-3xl font-bold text-[#B47A1F]">
            {stats.needsVerification}
          </p>
          <p className="mt-1 text-[11px] text-[#738091]">
            Review or confirm manually
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E6E1D7] p-5 shadow-xs">
          <p className="text-xs font-medium text-[#5C6776]">
            Uploaded This Month
          </p>
          <p className="mt-2 text-3xl font-bold text-[#2F5D8A]">
            {stats.uploadedThisMonth}
          </p>
          <p className="mt-1 text-[11px] text-[#738091]">
            Current calendar month
          </p>
        </div>
      </section>

      {/* Quick Upload + Recent Reports */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6">
          <h2 className="text-base font-bold text-[#14263D]">
            Quick Report Upload
          </h2>
          <p className="mt-1 text-xs text-[#5C6776]">
            Digital PDFs, scanned PDFs, and JPG/PNG images (Groq Vision OCR).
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
                  ? 'border-[#2F5D8A] bg-[#EBF2F8]'
                  : 'border-[#D9D2C5] bg-[#F8F6F2] hover:border-[#2F5D8A]/60'
              }`}
            >
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
                className="sr-only"
              />
              {selectedFile ? (
                <div>
                  <p className="text-sm font-semibold text-[#14263D]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[#5C6776] mt-0.5">
                    {formatFileSize(selectedFile.size)} &middot; Click to change
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-[#14263D]">
                    Click to upload or drag &amp; drop
                  </p>
                  <p className="text-xs text-[#5C6776] mt-0.5">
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F5D8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {uploading && (
                <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              )}
              {uploading ? uploadStatus || 'Analyzing report...' : 'Analyze Report'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#14263D]">
                Recent Reports
              </h2>
              <p className="text-xs text-[#5C6776]">
                {user
                  ? `Latest records for ${activeProfile?.name || 'Self'}`
                  : 'Demo preview records'}
              </p>
            </div>
            <Link
              to="/reports"
              className="text-xs font-semibold text-[#2F5D8A] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>

          {reportsError && (
            <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
              {reportsError}
            </div>
          )}

          {historyLoading ? (
            <p className="text-sm text-[#5C6776] py-10 text-center">
              Loading saved reports...
            </p>
          ) : visibleReports.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D9D2C5] bg-[#F8F6F2] px-6 py-10 text-center">
              <p className="text-sm font-medium text-[#14263D]">
                No reports yet for this profile.
              </p>
              <p className="text-xs text-[#5C6776] mt-1">
                Upload a report or click <strong>Load Demo Data</strong> to
                preview charts and summaries.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleReports.slice(0, 4).map((report) => {
                const routeKey = report._routeId || report.report_id
                const flags = (report.parameters || []).filter((p) => {
                  const st = normalizeStatus(p.status)
                  return st === 'High' || st === 'Low'
                }).length
                return (
                  <div
                    key={routeKey}
                    className="rounded-xl border border-[#EAE5DC] bg-[#FBF9F6] p-4 flex flex-wrap items-center justify-between gap-3 hover:border-[#2F5D8A]/40 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#14263D]">
                        {report.report_type || 'General Lab Report'}
                      </p>
                      <p className="text-xs text-[#5C6776] mt-0.5">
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
                        className="rounded-lg bg-[#2F5D8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70]"
                      >
                        Open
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
      </div>

      {/* Health Trends Preview */}
      {user && activeProfileId && savedReports.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#14263D]">
              Health Trends Preview
            </h2>
            <Link
              to="/trends"
              className="text-xs font-semibold text-[#2F5D8A] hover:underline"
            >
              Open Before vs. After Compare &rarr;
            </Link>
          </div>
          <Suspense
            fallback={
              <div className="rounded-2xl bg-white border border-[#E6E1D7] p-6 text-center text-sm text-[#5C6776]">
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
        </div>
      )}

      {/* Doctor Prep Preview */}
      {latestReport && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#14263D]">
              Doctor Prep Preview ({latestReport.report_type})
            </h2>
            <Link
              to="/doctor-prep"
              className="text-xs font-semibold text-[#2F5D8A] hover:underline"
            >
              Open Doctor Prep Page &rarr;
            </Link>
          </div>
          <DoctorPrepCard
            parameters={latestReport.parameters || []}
            trendNote={trendNote}
            language={language}
          />
        </div>
      )}
    </main>
  )
}
