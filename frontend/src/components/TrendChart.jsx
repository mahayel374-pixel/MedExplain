import { useEffect, useMemo, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../context/AuthContext.jsx'
import { getText } from '../utils/i18n.js'

export default function TrendChart({
  apiUrl,
  token,
  profileId,
  reports,
  onTrendNoteChange,
}) {
  const { language } = useAuth()
  const t = getText(language)
  const tc = t.trendChart
  const availableTests = useMemo(() => {
    const counts = new Map()
    for (const report of reports || []) {
      const seenInReport = new Set()
      for (const param of report.parameters || []) {
        const name = (param.test_name || '').trim()
        if (!name) continue
        const key = name.toLowerCase()
        if (seenInReport.has(key)) continue
        seenInReport.add(key)
        const existing = counts.get(key) || { name, count: 0 }
        existing.count += 1
        counts.set(key, existing)
      }
    }
    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    )
  }, [reports])

  const [selectedTest, setSelectedTest] = useState('')
  const [trendData, setTrendData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!availableTests.length) {
      setSelectedTest('')
      setTrendData(null)
      onTrendNoteChange?.('')
      return
    }
    const stillExists = availableTests.some((t) => t.name === selectedTest)
    if (!stillExists) {
      setSelectedTest(availableTests[0].name)
    }
  }, [availableTests, selectedTest, onTrendNoteChange])

  useEffect(() => {
    if (!selectedTest || !profileId || !token) return
    let cancelled = false

    const fetchTrend = async () => {
      setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({
          profile_id: profileId,
          test_name: selectedTest,
        })
        const response = await fetch(`${apiUrl}/reports/compare?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const payload = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(payload?.detail || `Compare failed (${response.status}).`)
        }
        if (!cancelled) {
          setTrendData(payload)
          const numericPoints = (payload.points || []).filter(
            (p) => typeof p.value === 'number' && !Number.isNaN(p.value)
          )
          if (numericPoints.length >= 2) {
            const first = numericPoints[0]
            const last = numericPoints[numericPoints.length - 1]
            const note = `${payload.test_name}: ${first.value}${first.unit ? ` ${first.unit}` : ''} (${first.date}) → ${last.value}${last.unit ? ` ${last.unit}` : ''} (${last.date}).`
            onTrendNoteChange?.(note)
          } else {
            onTrendNoteChange?.('')
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || tc.loadError)
          onTrendNoteChange?.('')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchTrend()
    return () => {
      cancelled = true
    }
  }, [apiUrl, token, profileId, selectedTest, reports.length, onTrendNoteChange])

  if (!availableTests.length) {
    return null
  }

  const numericPoints = (trendData?.points || []).filter(
    (p) => typeof p.value === 'number' && !Number.isNaN(p.value)
  )

  return (
    <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#14263D]">
            {tc.title}
          </h3>
          <p className="text-xs text-[#5C6776] mt-0.5">
            {tc.subtitle}
          </p>
        </div>

        <select
          aria-label={tc.selectParam}
          value={selectedTest}
          onChange={(e) => setSelectedTest(e.target.value)}
          className="rounded-xl border border-[#D9D2C5] bg-white px-3 py-2 text-sm font-medium text-[#14263D] focus:border-[#2F5D8A] focus:outline-none focus:ring-2 focus:ring-[#2F5D8A]/20"
        >
          {availableTests.map((t) => (
            <option key={t.name} value={t.name}>
              {t.name} ({t.count})
            </option>
          ))}
        </select>
      </div>

      {trendData?.comparison_note && (
        <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-900">
          {tc.notePrefix}: {trendData.comparison_note}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="mt-5 h-64 w-full">
        {loading ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500">
            {tc.loading}
          </div>
        ) : numericPoints.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500">
            {tc.noNumeric(selectedTest)}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={numericPoints}
              margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 12, fill: '#475569' }}
                stroke="#CBD5E1"
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#475569' }}
                stroke="#CBD5E1"
                width={50}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#E2E8F0',
                  fontSize: '12px',
                }}
                formatter={(val, _name, item) => [
                  `${val}${item?.payload?.unit ? ` ${item.payload.unit}` : ''} (${item?.payload?.status === 'Review' ? 'Needs Verification' : item?.payload?.status || 'Needs Verification'})`,
                  selectedTest,
                ]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#2F5D8A"
                strokeWidth={2.5}
                dot={{ r: 5, fill: '#2F5D8A', strokeWidth: 2, stroke: '#FFFFFF' }}
                activeDot={{ r: 7, fill: '#2A8C82' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {numericPoints.length === 1 && (
        <p className="mt-2 text-xs text-slate-500">
          {tc.singlePoint(selectedTest)}
        </p>
      )}
    </section>
  )
}
