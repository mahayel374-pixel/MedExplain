export function resolveApiUrl(env = {}) {
  const configured = (env?.VITE_API_BASE_URL || env?.VITE_API_URL || '').trim()
  const fallback = env?.PROD
    ? 'https://medexplain-yny9.onrender.com'
    : 'http://localhost:8000'
  return (configured || fallback).replace(/\/+$/, '')
}

export const API_URL = resolveApiUrl(import.meta.env)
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
