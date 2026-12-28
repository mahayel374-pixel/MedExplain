import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchWithRetry } from '../utils/fetchWithRetry.js'
import { API_URL } from '../utils/formatters.js'
import { getText, SUPPORTED_LANGUAGES } from '../utils/i18n.js'

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const location = useLocation()
  const { completeAuth, language } = useAuth()
  const t = getText(language)
  const a = t.auth
  const redirectTarget = location.state?.from || '/dashboard'

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState(language)
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setStatusMsg('')
    setError('')

    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login'
      const body = isRegister
        ? {
            name,
            email,
            password,
            preferred_language: preferredLanguage,
          }
        : { email, password }

      const response = await fetchWithRetry(
        `${API_URL}${endpoint}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        { onRetry: (msg) => setStatusMsg(msg) }
      )
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.detail || `Request failed (${response.status}).`)
      }

      completeAuth(payload)
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      setError(err.message || a.authFailed)
    } finally {
      setLoading(false)
      setStatusMsg('')
    }
  }

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-12 flex items-center">
      <div className="w-full grid gap-8 md:grid-cols-12 items-stretch">
        <div className="md:col-span-5 rounded-2xl bg-[#14263D] text-white p-8 flex flex-col justify-between shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7CC7BE]">
              {a.eyebrow}
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold leading-tight">
              {a.leftTitle}
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              {a.leftDesc}
            </p>
          </div>

          <ul className="mt-8 space-y-2.5 text-sm text-slate-200">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7CC7BE]" />
              {a.leftBullet1}
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7CC7BE]" />
              {a.leftBullet2}
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7CC7BE]" />
              {a.leftBullet3}
            </li>
          </ul>
        </div>

        <div className="md:col-span-7 rounded-2xl bg-white border border-[#E6E1D7] shadow-sm p-8">
          <h2 className="text-2xl font-bold text-[#14263D]">
            {isRegister ? a.registerHeading : a.loginHeading}
          </h2>
          <p className="text-sm text-[#5C6776] mt-1">
            {isRegister ? a.registerSub : a.loginSub}
          </p>

          <div className="grid grid-cols-2 rounded-xl bg-[#F8F6F2] border border-[#E6E1D7] p-1 text-xs font-semibold my-6">
            <Link
              to="/login"
              className={`rounded-lg py-2 text-center transition-colors ${
                !isRegister
                  ? 'bg-white text-[#2F5D8A] shadow-xs'
                  : 'text-[#5C6776] hover:text-[#14263D]'
              }`}
            >
              {t.signIn}
            </Link>
            <Link
              to="/register"
              className={`rounded-lg py-2 text-center transition-colors ${
                isRegister
                  ? 'bg-white text-[#2F5D8A] shadow-xs'
                  : 'text-[#5C6776] hover:text-[#14263D]'
              }`}
            >
              {t.register}
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-[#14263D] mb-1"
                >
                  {a.fullName}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={a.namePlaceholder}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2.5 text-sm text-[#14263D] focus:border-[#2F5D8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F5D8A]/15"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                {a.email}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={a.emailPlaceholder}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2.5 text-sm text-[#14263D] focus:border-[#2F5D8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F5D8A]/15"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                {a.password}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={a.passwordPlaceholder}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2.5 text-sm text-[#14263D] focus:border-[#2F5D8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F5D8A]/15"
              />
            </div>

            {isRegister && (
              <div>
                <label
                  htmlFor="auth-lang"
                  className="block text-xs font-semibold text-[#14263D] mb-1"
                >
                  {t.preferredLanguage}
                </label>
                <select
                  id="auth-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2.5 text-sm text-[#14263D] focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.native} ({lang.label})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#5C6776]">{a.langHint}</p>
              </div>
            )}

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
              className="w-full rounded-xl bg-[#2F5D8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading
                ? statusMsg || a.pleaseWait
                : isRegister
                  ? a.createAccount
                  : t.signIn}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
