import { normalizeStatus } from '../utils/formatters.js'

function parseNumber(str) {
  if (typeof str === 'number') return Number.isFinite(str) ? str : null
  if (typeof str !== 'string') return null
  const cleaned = str.trim()
  if (!cleaned || /^[<>≤≥]/.test(cleaned)) return null
  const match = cleaned.match(/^[+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?/)
  if (!match) return null
  const num = Number(match[0].replace(/,/g, ''))
  return Number.isFinite(num) ? num : null
}

function parseBounds(refRange) {
  if (typeof refRange !== 'string') return { low: null, high: null }
  const text = refRange.trim()
  if (!text) return { low: null, high: null }

  const rangeMatch = text.match(
    /([+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)\s*(?:-|–|—|\bto\b)\s*([+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)/i
  )
  if (rangeMatch) {
    const low = Number(rangeMatch[1].replace(/,/g, ''))
    const high = Number(rangeMatch[2].replace(/,/g, ''))
    if (Number.isFinite(low) && Number.isFinite(high) && low <= high) {
      return { low, high }
    }
  }

  const upperMatch = text.match(
    /(?:<=|≤|<|up\s*to|less\s*than|below|under)\s*([+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)/i
  )
  if (upperMatch) {
    const high = Number(upperMatch[1].replace(/,/g, ''))
    if (Number.isFinite(high)) return { low: null, high }
  }

  const lowerMatch = text.match(
    /(?:>=|≥|>|greater\s*than|above|over|at\s*least)\s*([+-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)/i
  )
  if (lowerMatch) {
    const low = Number(lowerMatch[1].replace(/,/g, ''))
    if (Number.isFinite(low)) return { low, high: null }
  }

  return { low: null, high: null }
}

const DOT_COLOR = {
  Normal: 'bg-emerald-600 ring-emerald-200',
  High: 'bg-amber-600 ring-amber-200',
  Low: 'bg-rose-600 ring-rose-200',
  'Needs Verification': 'bg-slate-500 ring-slate-200',
}

export default function RangeBar({ value, refRange, status, compact = false }) {
  const numVal = parseNumber(value)
  const { low, high } = parseBounds(refRange)

  if (numVal === null || (low === null && high === null)) {
    return (
      <span className="text-[11px] text-slate-400 italic">
        No numeric bar
      </span>
    )
  }

  // Build visual domain with soft outer margins for Low / High zones
  let minDomain
  let maxDomain
  let normalStartPct
  let normalWidthPct

  if (low !== null && high !== null) {
    const span = Math.max(high - low, Math.abs(high) * 0.2, 1)
    const pad = span * 0.45
    minDomain = Math.min(low - pad, numVal)
    maxDomain = Math.max(high + pad, numVal)
    if (maxDomain === minDomain) maxDomain = minDomain + 1
    normalStartPct = ((low - minDomain) / (maxDomain - minDomain)) * 100
    normalWidthPct = ((high - low) / (maxDomain - minDomain)) * 100
  } else if (high !== null) {
    minDomain = Math.min(0, numVal)
    maxDomain = Math.max(high * 1.5, numVal * 1.1, high + 1)
    normalStartPct = 0
    normalWidthPct = ((high - minDomain) / (maxDomain - minDomain)) * 100
  } else {
    minDomain = Math.min(0, low * 0.4, numVal)
    maxDomain = Math.max(low * 2.0, numVal * 1.1, low + 1)
    normalStartPct = ((low - minDomain) / (maxDomain - minDomain)) * 100
    normalWidthPct = 100 - normalStartPct
  }

  const markerPct = Math.max(
    4,
    Math.min(96, ((numVal - minDomain) / (maxDomain - minDomain)) * 100)
  )
  const normStatus = normalizeStatus(status)

  return (
    <div
      className={compact ? 'w-full' : 'w-32 sm:w-40'}
      aria-label={`Value ${numVal} plotted against reference range ${refRange}`}
    >
      <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-visible border border-slate-200/80">
        {/* Low zone hint */}
        {low !== null && normalStartPct > 0 && (
          <div
            className="absolute top-0 bottom-0 left-0 rounded-l-full bg-rose-100/90"
            style={{ width: `${Math.max(0, normalStartPct)}%` }}
          />
        )}
        {/* Normal zone */}
        <div
          className="absolute top-0 bottom-0 bg-emerald-200/95"
          style={{
            left: `${Math.max(0, normalStartPct)}%`,
            width: `${Math.max(4, Math.min(100 - normalStartPct, normalWidthPct))}%`,
            borderRadius:
              low === null
                ? '9999px 0 0 9999px'
                : high === null
                  ? '0 9999px 9999px 0'
                  : '0',
          }}
        />
        {/* High zone hint */}
        {high !== null && normalStartPct + normalWidthPct < 100 && (
          <div
            className="absolute top-0 bottom-0 right-0 rounded-r-full bg-amber-100/95"
            style={{
              width: `${Math.max(0, 100 - (normalStartPct + normalWidthPct))}%`,
            }}
          />
        )}
        {/* Value marker dot */}
        <span
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full ring-2 border-2 border-white shadow-sm ${DOT_COLOR[normStatus]}`}
          style={{ left: `${markerPct}%` }}
        />
      </div>
      {!compact && (
        <div className="mt-1 flex justify-between text-[10px] text-slate-400 leading-none">
          <span>{low !== null ? low : '0'}</span>
          <span>{high !== null ? high : `${low}+`}</span>
        </div>
      )}
    </div>
  )
}
