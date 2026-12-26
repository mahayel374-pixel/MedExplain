import { lazy, Suspense, useMemo, useRef, useState } from 'react'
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

  const uploadSectionRef = useRef(null)
  const fileInputRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStatus, setUploadStatus] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [exportingId, setExportingId] = useState(null)
  const [loadingDemo, setLoadingDemo] = useState(false)
  const [demoMessage, setDemoMessage] = useState('')
  const [showAddProfile, setShowAddProfile] = useState(false)
  const [newProfileName, setNewProfileName] = useState('')

  const scrollToUpload = () => {
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => fileInputRef.current?.focus(), 300)
  }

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

  const uploadWithProgress = (formData) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_URL}/upload`)
      xhr.timeout = 60000
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.min(95, Math.round((event.loaded / event.total) * 100))
          setUploadProgress(pct)
          if (pct >= 95) {
            setUploadStatus('Processing report & redacting PII...')
          } else {
            setUploadStatus(`Uploading (${pct}%)...`)
          }
        }
      }
      xhr.onload = () => {
        let payload = null
        try {
          payload = JSON.parse(xhr.responseText)
        } catch {
          payload = null
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadProgress(100)
          resolve(payload)
        } else {
          reject(
            new Error(payload?.detail || `Upload failed (${xhr.status}).`)
          )
        }
      }
      xhr.onerror = () =>
        reject(new Error('Unable to reach the MedExplain API. Please retry.'))
      xhr.ontimeout = () =>
        reject(new Error('Upload timed out while the server was busy. Please retry.'))
      xhr.send(formData)
    })

  const handleUpload = async (event) => {
    event.preventDefault()
    if (!selectedFile) {
      setUploadError('Please choose a medical report file first.')
      return
    }

    setUploading(true)
    setUploadProgress(5)
    setUploadStatus('Starting upload...')
    setUploadSuccess('')
    setUploadError('')
    setDemoMessage('')

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (activeProfileId) formData.append('profile_id', activeProfileId)

      const payload = await uploadWithProgress(formData)

      const routeId = registerSessionReport(payload)
      setSelectedFile(null)
      setUploadSuccess('Report analyzed successfully. Opening report details...')
      if (payload?.saved) await refreshReports()
      navigate(`/reports/${routeId}`)
    } catch (err) {
      setUploadError(err.message || 'Unable to reach the MedExplain API.')
    } finally {
      setUploading(false)
      setUploadStatus('')
      setUploadProgress(0)
    }
  }

  const handleDownloadPdf = async (report) => {
    const rid = report._routeId || report.report_id
    setExportingId(rid)
    setUploadError('')
    try {
      const res = await fetchWithRetry(`${API_URL}/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report }),
      })
      if (!res.ok) throw new Error(`PDF export failed (${res.status}).`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'MedExplain_Summary.pdf'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setUploadError(err.message || 'Could not export PDF summary.')
    } finally {
      setExportingId(null)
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

      {/* Welcome Banner */}
      <section className="rounded-2xl bg-[#14263D] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-xs">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7CC7BE]">
            Patient Education Workspace &middot; {activeProfile?.name || 'Self'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold leading-tight">
            Understand Your Health Reports with Confidence
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Upload your medical reports and understand your laboratory results
            in simple English or Telugu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={scrollToUpload}
            className="rounded-xl bg-[#2A8C82] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#22746C] transition-colors cursor-pointer"
          >
            Upload a Report
          </button>
          <Link
            to="/reports"
            className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
          >
            View Previous Reports
          </Link>
        </div>
      </section>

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
        <section
          ref={uploadSectionRef}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6"
        >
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
                ref={fileInputRef}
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

            {uploading && (
              <div className="space-y-1.5" aria-live="polite">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#4A5A6E]">
                  <span>{uploadStatus || 'Processing report...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#EFEBE3] overflow-hidden">
                  <div
                    className="h-full bg-[#2F5D8A] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadSuccess && (
              <div
                role="status"
                className="rounded-xl bg-[#ECF6F4] border border-[#CFE7E3] px-3.5 py-2.5 text-xs text-[#1F6A62]"
              >
                {uploadSuccess}
              </div>
            )}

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
                const processingLabel = report.manually_verified
                  ? 'Verified'
                  : report.ocr_used
                    ? 'OCR Extracted'
                    : 'Analyzed'
                return (
                  <div
                    key={routeKey}
                    className="rounded-xl border border-[#EAE5DC] bg-[#FBF9F6] p-4 flex flex-wrap items-center justify-between gap-3 hover:border-[#2F5D8A]/40 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#14263D]">
                          {report.report_type || 'General Lab Report'}
                        </p>
                        <span className="rounded-full bg-[#EBF2F8] border border-[#CFE0EE] px-2 py-0.5 text-[10px] font-semibold text-[#2F5D8A]">
                          {activeProfile?.name || 'Self'}
                        </span>
                        <span className="rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-2 py-0.5 text-[10px] font-semibold text-[#2A8C82]">
                          {processingLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C6776]">
                        {report.report_date ||
                          String(report.created_at || '').slice(0, 10) ||
                          'Date unknown'}{' '}
                        &middot; {(report.parameters || []).length} parameters
                        {flags > 0 ? ` · ${flags} flagged` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/reports/${routeKey}`}
                        className="rounded-lg bg-[#2F5D8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70]"
                      >
                        View Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(report)}
                        disabled={exportingId === routeKey}
                        className="rounded-lg border border-[#E6E1D7] bg-white px-3 py-1.5 text-xs font-semibold text-[#14263D] hover:bg-[#F8F6F2] disabled:opacity-60 cursor-pointer"
                      >
                        {exportingId === routeKey ? 'PDF...' : 'PDF'}
                      </button>
                      {user && report.saved && (
                        confirmDeleteId === report.report_id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteReport(report.report_id)
                                setConfirmDeleteId(null)
                              }}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-[#5C6776] px-1 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(report.report_id)}
                            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            Delete
                          </button>
                        )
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
              Doctor Prep Preview ({latestReport.report_type}
              {latestReport.report_date ? ` · ${latestReport.report_date}` : ''})
            </h2>
            <Link
              to="/doctor-prep"
              className="text-xs font-semibold text-[#2F5D8A] hover:underline"
            >
              Open Doctor Prep &rarr;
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
