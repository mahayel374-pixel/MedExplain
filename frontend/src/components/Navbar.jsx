import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { SUPPORTED_LANGUAGES } from '../utils/i18n.js'

export default function Navbar() {
  const { user, language, setLanguage, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const isActive = (path) =>
    location.pathname === path
      ? 'text-[#2F5D8A] font-semibold'
      : 'text-[#4A5A6E] hover:text-[#14263D] font-medium'

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E6E1D7]">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-7">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-[#2F5D8A] text-white flex items-center justify-center font-bold text-lg shadow-xs">
              M
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-[#14263D] group-hover:text-[#2F5D8A] transition-colors">
                MedExplain
              </span>
              <span className="hidden sm:block text-[11px] leading-none text-[#5C6776]">
                Calm Report Understanding
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-sm">
            <Link to="/" className={isActive('/')}>
              Home
            </Link>
            <Link to="/dashboard" className={isActive('/dashboard')}>
              Dashboard
            </Link>
            <Link to="/reports" className={isActive('/reports')}>
              Documents
            </Link>
            <Link to="/trends" className={isActive('/trends')}>
              Trends
            </Link>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Preferred language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-xl border border-[#E6E1D7] bg-[#F8F6F2] px-2.5 py-1.5 text-xs font-semibold text-[#14263D] focus:border-[#2F5D8A] focus:outline-none cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.native}
              </option>
            ))}
          </select>

          {user ? (
            <>
              <Link
                to="/dashboard"
                className="rounded-xl bg-[#2F5D8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70] transition-colors"
              >
                Open Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-[#E6E1D7] px-3 py-1.5 text-xs font-medium text-[#4A5A6E] hover:text-[#14263D] hover:bg-[#F8F6F2] cursor-pointer"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/dashboard"
                className="md:hidden rounded-xl border border-[#E6E1D7] bg-white px-3 py-1.5 text-xs font-semibold text-[#14263D]"
              >
                Dashboard
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-[#E6E1D7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14263D] hover:bg-[#F8F6F2] transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#2F5D8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70] shadow-xs transition-colors"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
