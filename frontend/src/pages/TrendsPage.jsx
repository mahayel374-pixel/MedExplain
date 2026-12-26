import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import StatusPill from '../components/StatusPill.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { API_URL, formatDisplayValue, normalizeStatus } from '../utils/formatters.js'

const TrendChart = lazy(() => import('../components/TrendChart.jsx'))

function parseNum(raw) {
  const m = String(raw ?? '').match(/^[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?/)
  if (!m) return null
  const n = Number(m[0].replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

function classifyChange(beforeParam, afterParam) {
  const bStatus = normalizeStatus(beforeParam.status)
  const aStatus = normalizeStatus(afterParam.status)
  const bNum = parseNum(beforeParam.value)
  const aNum = parseNum(afterParam.value)

  const unitChanged =
    Boolean(beforeParam.unit && afterParam.unit) &&
    beforeParam.unit.trim().toLowerCase() !== afterParam.unit.trim().toLowerCase()
  const rangeChanged =
    Boolean(beforeParam.ref_range && afterParam.ref_range) &&
    beforeParam.ref_range.replace(/\s+/g, '').toLowerCase() !==
      afterParam.ref_range.replace(/\s+/g, '').toLowerCase()

  if (unitChanged || rangeChanged) {
    return {
      label: 'Needs Clarification',
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      note: unitChanged && rangeChanged
        ? 'Units and lab ranges changed'
        : unitChanged
          ? 'Units differ across reports'
          : 'Lab range changed',
    }
  }

  if (bStatus !== 'Normal' && aStatus === 'Normal') {
    return {
      label: 'Moved Into Range',
      tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      note: 'Improved into printed lab range',
    }
  }
  if (bStatus === 'Normal' && aStatus !== 'Normal' && aStatus !== 'Needs Verification') {
    return {
      label: 'Needs Doctor Review',
      tone: 'bg-rose-50 text-rose-700 border-rose-200',
      note: 'Moved outside printed lab range',
    }
  }
  if (bNum !== null && aNum !== null) {
    const delta = aNum - bNum
    if (Math.abs(delta) < 0.01) {
      return {
        label: 'Stable',
        tone: 'bg-slate-100 text-slate-700 border-slate-200',
        note: 'Unchanged',
      }
    }
    return {
      label: delta > 0 ? `Up (+${delta.toFixed(1)})` : `Down (${delta.toFixed(1)})`,
      tone: 'bg-[#EBF2F8] text-[#2F5D8A] border-[#CFE0EE]',
      note: aStatus === 'Normal' ? 'Still within range' : 'Discuss with your doctor',
    }
  }
  return {
    label: 'Needs Clarification',
    tone: 'bg-slate-100 text-slate-700 border-slate-200',
    note: 'Non-numeric comparison',
  }
}

export default function TrendsPage() {
  const {
    user,
    token,
    activeProfile,
    activeProfileId,
    profileRevision,
    savedReports,
    sessionReports,
    language,
    setTrendNote,
  } = useAuth()

  const reports = useMemo(() => {
    const list = user ? savedReports : Object.values(sessionReports || {})
    return [...list].sort((a, b) =>
      String(a.report_date || a.created_at || '').localeCompare(
        String(b.report_date || b.created_at || '')
      )
    )
  }, [user, savedReports, sessionReports])

  const [beforeId, setBeforeId] = useState('')
  const [afterId, setAfterId] = useState('')

  useEffect(() => {
    setBeforeId('')
    setAfterId('')
  }, [profileRevision])

  useEffect(() => {
    if (reports.length >= 2) {
      if (!reports.some((r) => (r._routeId || r.report_id) === beforeId)) {
        setBeforeId(reports[0]._routeId || reports[0].report_id)
      }
      if (!reports.some((r) => (r._routeId || r.report_id) === afterId)) {
        const last = reports[reports.length - 1]
        setAfterId(last._routeId || last.report_id)
      }
    } else if (reports.length === 1) {
      setBeforeId(reports[0]._routeId || reports[0].report_id)
      setAfterId(reports[0]._routeId || reports[0].report_id)
    }
  }, [reports, beforeId, afterId])

  const beforeReport = reports.find((r) => (r._routeId || r.report_id) === beforeId)
  const afterReport = reports.find((r) => (r._routeId || r.report_id) === afterId)

  const comparisonRows = useMemo(() => {
    if (!beforeReport || !afterReport) return []
    const afterMap = new Map()
    for (const p of afterReport.parameters || []) {
      afterMap.set((p.test_name || '').trim().toLowerCase(), p)
    }
    const rows = []
    for (const bp of beforeReport.parameters || []) {
      const key = (bp.test_name || '').trim().toLowerCase()
      const ap = afterMap.get(key)
      if (!ap) continue
      rows.push({
        testName: bp.test_name,
        before: bp,
        after: ap,
        change: classifyChange(bp, ap),
      })
    }
    return rows
  }, [beforeReport, afterReport])

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
          Longitudinal Insights
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
          Health Trends &amp; Before vs. After Comparison
        </h1>
        <p className="text-sm text-[#4A5A6E] mt-1">
          Compare matching parameters across reports for{' '}
          <strong>{user ? activeProfile?.name || 'Self' : 'Guest Demo'}</strong>.
          Unit or reference-range differences are automatically flagged.
        </p>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-[#D9D2C5] p-12 text-center">
          <p className="text-base font-semibold text-[#14263D]">
            No reports available to compare yet.
          </p>
          <p className="text-xs text-[#5C6776] mt-1">
            Upload reports or click <strong>Load Demo Data</strong> on the
            Dashboard to see trends and before-vs-after comparisons.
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
          {/* Before vs After Selector & Side-by-Side Table */}
          <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs overflow-hidden">
            <div className="px-6 py-5 border-b border-[#EFEBE3] bg-[#FBF9F6] flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-semibold text-[#5C6776] mb-1">
                  Before Report (Earlier)
                </label>
                <select
                  value={beforeId}
                  onChange={(e) => setBeforeId(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-white px-3 py-2 text-sm text-[#14263D]"
                >
                  {reports.map((r) => {
                    const key = r._routeId || r.report_id
                    return (
                      <option key={key} value={key}>
                        {r.report_date || 'No Date'} — {r.report_type}
                      </option>
                    )
                  })}
                </select>
              </div>

              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-semibold text-[#5C6776] mb-1">
                  After Report (Later)
                </label>
                <select
                  value={afterId}
                  onChange={(e) => setAfterId(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-white px-3 py-2 text-sm text-[#14263D]"
                >
                  {reports.map((r) => {
                    const key = r._routeId || r.report_id
                    return (
                      <option key={key} value={key}>
                        {r.report_date || 'No Date'} — {r.report_type}
                      </option>
                    )
                  })}
                </select>
              </div>
            </div>

            {comparisonRows.length === 0 ? (
              <div className="p-8 text-sm text-[#5C6776] text-center">
                No matching parameter names were found between the selected
                reports.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8F6F2] border-b border-[#EFEBE3] text-xs font-semibold uppercase tracking-wider text-[#5C6776]">
                      <th className="px-6 py-3">Parameter</th>
                      <th className="px-6 py-3">
                        Before ({beforeReport?.report_date || 'Earlier'})
                      </th>
                      <th className="px-6 py-3">
                        After ({afterReport?.report_date || 'Later'})
                      </th>
                      <th className="px-6 py-3">Change &amp; Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE4]">
                    {comparisonRows.map((row) => (
                      <tr key={row.testName} className="hover:bg-[#FBF9F6]">
                        <td className="px-6 py-4 font-semibold text-[#14263D]">
                          {row.testName}
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-[#14263D]">
                            {formatDisplayValue(row.before.value, row.before.unit)}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="text-[11px] text-[#738091]">
                              {row.before.ref_range || 'No range'}
                            </span>
                            <StatusPill
                              status={row.before.status}
                              language={language}
                            />
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-[#14263D]">
                            {formatDisplayValue(row.after.value, row.after.unit)}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="text-[11px] text-[#738091]">
                              {row.after.ref_range || 'No range'}
                            </span>
                            <StatusPill
                              status={row.after.status}
                              language={language}
                            />
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${row.change.tone}`}
                          >
                            {row.change.label}
                          </span>
                          <p className="mt-1 text-[11px] text-[#5C6776]">
                            {row.change.note}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Line Chart (when authenticated with MongoDB/memory history) */}
          {user && activeProfileId && savedReports.length > 0 && (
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
          )}
        </>
      )}
    </main>
  )
}
