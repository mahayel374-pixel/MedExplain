import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DoctorPrepCard, {
  buildDoctorQuestions,
} from '../components/DoctorPrepCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchWithRetry } from '../utils/fetchWithRetry.js'
import { API_URL } from '../utils/formatters.js'

export default function DoctorPrepPage() {
  const {
    user,
    activeProfile,
    profileRevision,
    savedReports,
    sessionReports,
    trendNote,
    language,
  } = useAuth()

  const reports = useMemo(
    () => (user ? savedReports : Object.values(sessionReports || {})),
    [user, savedReports, sessionReports]
  )

  const [selectedId, setSelectedId] = useState('')
  const [customNote, setCustomNote] = useState('')
  const [customQuestions, setCustomQuestions] = useState([])
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setSelectedId('')
    setCustomNote('')
    setCustomQuestions([])
    setError('')
  }, [profileRevision])

  useEffect(() => {
    if (reports.length > 0 && !reports.some((r) => (r._routeId || r.report_id) === selectedId)) {
      setSelectedId(reports[0]._routeId || reports[0].report_id)
    }
  }, [reports, selectedId])

  const selectedReport = reports.find(
    (r) => (r._routeId || r.report_id) === selectedId
  )

  const handleAddQuestion = (event) => {
    event.preventDefault()
    const clean = customNote.trim()
    if (!clean) return
    setCustomQuestions((prev) => [...prev, clean])
    setCustomNote('')
  }

  const handleDownloadPdf = async () => {
    if (!selectedReport) return
    setExporting(true)
    setError('')
    try {
      const mergedQuestions = [
        ...buildDoctorQuestions(selectedReport.parameters || []),
        ...customQuestions,
      ].slice(0, 6)

      const res = await fetchWithRetry(`${API_URL}/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report: selectedReport,
          trend_note: trendNote || undefined,
          doctor_questions: mergedQuestions,
        }),
      })
      if (!res.ok) throw new Error(`PDF export failed (${res.status}).`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'MedExplain_Doctor_Prep.pdf'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message || 'Could not export Doctor Prep PDF.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            Appointment Readiness
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            Doctor Visit Preparation
          </h1>
          <p className="text-sm text-[#4A5A6E] mt-1">
            Review key out-of-range markers and bring calm, structured questions
            for <strong>{user ? activeProfile?.name || 'Self' : 'Guest'}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedReport && (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl border border-[#D9D2C5] bg-white px-4 py-2 text-xs font-semibold text-[#14263D] hover:bg-[#F3EFE8] cursor-pointer"
              >
                Print View
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={exporting}
                className="rounded-xl bg-[#2F5D8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
              >
                {exporting ? 'Generating PDF...' : 'Download Prep PDF'}
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      {!selectedReport ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#D9D2C5] p-12 text-center">
          <p className="text-base font-semibold text-[#14263D]">
            No reports available for preparation yet.
          </p>
          <p className="text-xs text-[#5C6776] mt-1">
            Upload a report or load Demo Data from the Dashboard first.
          </p>
          <Link
            to="/dashboard"
            className="mt-5 inline-flex rounded-xl bg-[#2F5D8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70]"
          >
            Go to Dashboard
          </Link>
        </div>
      ) : (
        <>
          <section className="no-print rounded-2xl bg-white border border-[#E6E1D7] p-4 flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-[#5C6776]">
              Report to prepare from:
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3 py-2 text-sm text-[#14263D]"
            >
              {reports.map((r) => {
                const key = r._routeId || r.report_id
                return (
                  <option key={key} value={key}>
                    {r.report_date || 'No date'} — {r.report_type}
                  </option>
                )
              })}
            </select>
          </section>

          <DoctorPrepCard
            parameters={selectedReport.parameters || []}
            trendNote={trendNote}
            language={language}
          />

          <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#14263D]">
                Your Own Questions &amp; Clarifications
              </h2>
              <p className="text-xs text-[#5C6776]">
                Add symptoms, medication timing questions, or notes to include
                in your printable summary / PDF export.
              </p>
            </div>

            {customQuestions.length > 0 && (
              <ul className="space-y-2">
                {customQuestions.map((q, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F6F2] border border-[#EAE5DC] px-4 py-2.5 text-sm text-[#14263D]"
                  >
                    <span>{q}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomQuestions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="no-print text-xs text-rose-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={handleAddQuestion}
              className="no-print flex flex-wrap gap-2.5"
            >
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g., Should I take Iron before or after breakfast?"
                className="flex-1 min-w-[220px] rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-4 py-2.5 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#2A8C82] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#22746C] cursor-pointer"
              >
                + Add Question
              </button>
            </form>
          </section>
        </>
      )}
    </main>
  )
}
