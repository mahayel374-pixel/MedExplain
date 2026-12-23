import { normalizeStatus } from '../utils/formatters.js'
import { getText } from '../utils/i18n.js'

const STATUS_STYLES = {
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  High: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-rose-50 text-rose-700 border-rose-200',
  'Needs Verification': 'bg-slate-100 text-slate-700 border-slate-200',
}

export default function StatusPill({ status, language = 'en' }) {
  const key = normalizeStatus(status)
  const t = getText(language)
  const display = t.status[key] || key
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[key]}`}
    >
      {display}
    </span>
  )
}
