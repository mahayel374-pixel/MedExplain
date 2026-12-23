import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { API_URL } from '../utils/formatters.js'

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const { completeAuth } = useAuth()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login'
      const body = isRegister ? { name, email, password } : { email, password }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.detail || `Request failed (${response.status}).`)
      }

      completeAuth(payload)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-12 flex items-center">
      <div className="w-full grid gap-8 md:grid-cols-12 items-stretch">
        {/* Left Informational Panel */}
        <div className="md:col-span-5 rounded-3xl bg-gradient-to-br from-teal-600 to-cyan-700 text-white p-8 flex flex-col justify-between shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
              MedExplain Account
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold leading-tight">
              Secure report history for you and your family.
            </h1>
            <p className="mt-3 text-sm text-teal-50 leading-relaxed">
              Manage separate sub-profiles (Self, Amma, Nanna), track lab value
              trends across visits, and revisit your Pre-Visit Doctor Prep Cards
              anytime.
            </p>
          </div>

          <ul className="mt-8 space-y-2.5 text-sm text-teal-50">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-200" />
              PII masked before AI processing &amp; tracing
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-200" />
              Strict per-profile isolation &amp; report deletion
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-200" />
              English &amp; తెలుగు educational explanations
            </li>
          </ul>
        </div>

        {/* Right Form Card */}
        <div className="md:col-span-7 rounded-3xl bg-white border border-slate-200 shadow-sm p-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                {isRegister ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {isRegister
                  ? 'A default "Self" profile is created automatically.'
                  : 'Sign in to access your saved reports and family profiles.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold mb-6">
            <Link
              to="/login"
              className={`rounded-lg py-2 text-center transition-colors ${
                !isRegister
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className={`rounded-lg py-2 text-center transition-colors ${
                isRegister
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Priya Sharma"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : isRegister
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            Just testing?{' '}
            <Link
              to="/dashboard"
              className="font-semibold text-teal-700 hover:underline"
            >
              Continue to Dashboard without an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
