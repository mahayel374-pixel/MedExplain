export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
export const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']

export function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDisplayValue(value, unit) {
  const val = (value ?? '').toString().trim()
  const u = (unit ?? '').toString().trim()
  if (!val) return '—'
  if (!u) return val
  if (val.toLowerCase().endsWith(u.toLowerCase())) return val
  return `${val} ${u}`
}

export function normalizeStatus(status) {
  const s = (status || '').toString().trim()
  if (!s || s === 'Review') return 'Needs Verification'
  if (['Normal', 'High', 'Low', 'Needs Verification'].includes(s)) return s
  return 'Needs Verification'
}
