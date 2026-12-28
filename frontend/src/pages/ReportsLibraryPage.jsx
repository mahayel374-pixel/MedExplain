import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchWithRetry } from '../utils/fetchWithRetry.js'
import { API_URL, normalizeStatus } from '../utils/formatters.js'
import { getText } from '../utils/i18n.js'

export default function ReportsLibraryPage() {
  const {
    user,
    activeProfile,
    profiles,
    activeProfileId,
    switchProfile,
    savedReports,
    sessionReports,
    historyLoading,
    deleteReport,
    refreshReports,
    language,
  } = useAuth()

  const t = getText(language)
  const rp = t.reportsPage
  const profileName = activeProfile?.name || t.selfLabel

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [dateFilter, setDateFilter] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [exportingId, setExportingId] = useState(null)
  const [error, setError] = useState('')

  const allReports = useMemo(() => {
    if (user) return savedReports
    return Object.values(sessionReports || {})
  }, [user, savedReports, sessionReports])

  const reportTypes = useMemo(() => {
    const types = new Set()
    for (const r of allReports) {
      if (r.report_type) types.add(r.report_type)
    }
    return ['ALL', ...Array.from(types).sort()]
  }, [allReports])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allReports.filter((r) => {
      if (typeFilter !== 'ALL' && r.report_type !== typeFilter) return false
      if (dateFilter) {
        const d = String(r.report_date || r.created_at || '')
        if (!d.includes(dateFilter)) return false
      }
      if (q) {
        const hay = [
          r.report_type,
          r.report_date,
          ...(r.parameters || []).map((p) => p.test_name),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allReports, query, typeFilter, dateFilter])

  const handleDownloadPdf = async (report) => {
    const rid = report._routeId || report.report_id
    setExportingId(rid)
    setError('')
    try {
      const res = await fetchWithRetry(`${API_URL}/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report }),
      })
      if (!res.ok) throw new Error(rp.pdfError)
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
      setError(err.message || rp.pdfError)
    } finally {
      setExportingId(null)
    }
  }

  const handleConfirmDelete = async (reportId) => {
    setDeletingId(reportId)
    setError('')
    try {
      const ok = await deleteReport(reportId)
      if (!ok) {
        setError(rp.deleteFailed)
      } else {
        await refreshReports()
      }
    } finally {
      setDeletingId(null)
      setConfirmDeleteId(null)
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            {rp.eyebrow}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            {rp.title}
          </h1>
          <p className="text-sm text-[#4A5A6E] mt-1">
            {rp.subtitlePrefix} <strong>{profileName}</strong>.
          </p>
        </div>

        <Link
          to="/dashboard"
          className="rounded-xl bg-[#2F5D8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#244B70]"
        >
          {rp.uploadNewBtn}
        </Link>
      </div>

      <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-4 sm:p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={rp.searchPlaceholder}
          className="rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
        />

        <select
          aria-label={rp.filterTypeLabel}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
        >
          {reportTypes.map((rt) => (
            <option key={rt} value={rt}>
              {rt === 'ALL' ? rp.allTypes : rt}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label={rp.filterDateLabel}
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
        />

        {user && (
          <select
            aria-label={rp.filterProfileLabel}
            value={activeProfileId}
            onChange={(e) => switchProfile(e.target.value)}
            className="rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {rp.profileOption(p.name)}
              </option>
            ))}
          </select>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800"
        >
          {error}
        </div>
      )}

      {historyLoading ? (
        <div className="rounded-2xl bg-white border border-[#E6E1D7] p-10 text-center text-sm text-[#5C6776]">
          {rp.loadingDocs}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#D9D2C5] p-12 text-center">
          <p className="text-base font-semibold text-[#14263D]">
            {rp.noMatchesTitle}
          </p>
          <p className="text-xs text-[#5C6776] mt-1">{rp.noMatchesDesc}</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F6F2] border-b border-[#EFEBE3] text-xs font-semibold uppercase tracking-wider text-[#5C6776]">
                  <th className="px-6 py-3">{rp.colDocument}</th>
                  <th className="px-6 py-3">{rp.colProfile}</th>
                  <th className="px-6 py-3">{rp.colDate}</th>
                  <th className="px-6 py-3">{rp.colStatus}</th>
                  <th className="px-6 py-3">{rp.colParams}</th>
                  <th className="px-6 py-3">{rp.colFlags}</th>
                  <th className="px-6 py-3 text-right">{rp.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {filtered.map((report) => {
                  const rid = report._routeId || report.report_id
                  const flags = (report.parameters || []).filter((p) => {
                    const st = normalizeStatus(p.status)
                    return st === 'High' || st === 'Low'
                  }).length
                  const uploadedTime = report.created_at
                    ? new Date(report.created_at).toLocaleTimeString(t.dateLocale, {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : ''
                  const rawProcessing = report.manually_verified
                    ? 'Verified'
                    : report.ocr_used
                      ? 'OCR Extracted'
                      : 'Analyzed'
                  const processingLabel =
                    t.processingStatus[rawProcessing] || rawProcessing
                  return (
                    <tr key={rid} className="hover:bg-[#FBF9F6]">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-[#14263D]">
                          {report.report_type || t.reportDetail}
                        </p>
                        <p className="text-[11px] text-[#738091]">
                          {String(report.source_type || 'pdf').toUpperCase()}
                          {report.pii_redacted ? ` · ${rp.piiBadge}` : ''}
                        </p>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="rounded-full bg-[#EBF2F8] border border-[#CFE0EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F5D8A]">
                          {profileName}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[#4A5A6E] whitespace-nowrap">
                        <p>{report.report_date || t.notSpecified}</p>
                        {uploadedTime && (
                          <p className="text-[11px] text-[#738091]">
                            {rp.addedTime(uploadedTime)}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#2A8C82]">
                          {processingLabel}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[#14263D]">
                        {(report.parameters || []).length}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            flags > 0
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {flags > 0 ? t.flaggedCount(flags) : t.allInRange}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/reports/${rid}`}
                            className="rounded-lg bg-[#2F5D8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70]"
                          >
                            {t.open}
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(report)}
                            disabled={exportingId === rid}
                            className="rounded-lg border border-[#E6E1D7] bg-white px-3 py-1.5 text-xs font-semibold text-[#14263D] hover:bg-[#F8F6F2] disabled:opacity-60 cursor-pointer"
                          >
                            {exportingId === rid ? t.pdfBusy : t.pdf}
                          </button>
                          {user && report.saved && (
                            confirmDeleteId === report.report_id ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === report.report_id}
                                  onClick={() => handleConfirmDelete(report.report_id)}
                                  className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                                >
                                  {deletingId === report.report_id ? t.deleting : t.confirm}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-xs text-[#5C6776] px-1 cursor-pointer"
                                >
                                  {t.cancel}
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(report.report_id)}
                                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                              >
                                {t.delete}
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  )
}
