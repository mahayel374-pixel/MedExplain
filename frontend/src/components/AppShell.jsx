import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getText, SUPPORTED_LANGUAGES } from '../utils/i18n.js'
import DisclaimerBanner from './DisclaimerBanner.jsx'

const NAV_DEFS = [
  { to: '/dashboard', key: 'dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6' },
  { to: '/reports', key: 'reports', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { to: '/trends', key: 'trends', icon: 'M3 17l6-6 4 4 8-8m0 0h-5m5 0v5' },
  { to: '/assistant', key: 'assistant', icon: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z' },
  { to: '/doctor-prep', key: 'doctorPrep', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  { to: '/family', key: 'family', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { to: '/settings', key: 'settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z' },
]

function NavIcon({ path, className = 'h-5 w-5 shrink-0' }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  )
}

export default function AppShell({ children }) {
  const { user, activeProfile, language, setLanguage, logout } = useAuth()
  const t = getText(language)
  const location = useLocation()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const handleLogout = () => {
    logout()
    setMobileOpen(false)
    setMenuOpen(false)
    navigate('/')
  }

  const isNavActive = (to) => {
    if (to === '/reports') return location.pathname.startsWith('/reports')
    return location.pathname === to
  }

  const hideAssistantFab =
    location.pathname === '/assistant' ||
    /^\/reports\/[^/]+/.test(location.pathname)

  const profileLabel = activeProfile?.name || t.selfLabel

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white border-r border-[#E6E1D7]">
      <div className="px-4 py-4 border-b border-[#EFEBE3] flex items-center justify-between gap-2">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="h-9 w-9 shrink-0 rounded-xl bg-[#2F5D8A] text-white flex items-center justify-center font-bold text-base shadow-xs">
            M
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <span className="block text-base font-bold tracking-tight text-[#14263D] truncate">
                {t.brandName}
              </span>
              <span className="block text-[10px] uppercase tracking-wider text-[#2A8C82] font-semibold">
                {t.workspaceTagline}
              </span>
            </div>
          )}
        </Link>

        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-[#5C6776] hover:bg-[#F8F6F2] hover:text-[#14263D] cursor-pointer"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d={collapsed ? 'M9 5l7 7-7 7' : 'M15 19l-7-7 7-7'}
              />
            </svg>
          </button>
        )}

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t.nav.closeMenu}
            className="rounded-lg p-1.5 text-[#5C6776] hover:bg-[#F8F6F2] cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_DEFS.map((item) => {
          const active = isNavActive(item.to)
          const label = t.nav[item.key]
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? label : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                active
                  ? 'bg-[#EBF2F8] text-[#2F5D8A] font-semibold'
                  : 'text-[#4A5A6E] hover:bg-[#F8F6F2] hover:text-[#14263D] font-medium'
              }`}
            >
              <NavIcon
                path={item.icon}
                className={`h-5 w-5 shrink-0 ${active ? 'text-[#2F5D8A]' : 'text-[#738091]'}`}
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{label}</span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-[#EFEBE3] p-3 space-y-3">
        {(!collapsed || isMobile) && (
          <div>
            <label
              htmlFor={isMobile ? 'sidebar-lang-mobile' : 'sidebar-lang-desktop'}
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#738091] mb-1 px-1"
            >
              {t.languageLabel}
            </label>
            <select
              id={isMobile ? 'sidebar-lang-mobile' : 'sidebar-lang-desktop'}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-[#E6E1D7] bg-[#F8F6F2] px-2.5 py-1.5 text-xs font-semibold text-[#14263D] focus:border-[#2F5D8A] focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} ({lang.label})
                </option>
              ))}
            </select>
          </div>
        )}

        {user ? (
          <div className="rounded-xl bg-[#F8F6F2] border border-[#E6E1D7] p-2.5">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 shrink-0 rounded-full bg-[#2A8C82] text-white flex items-center justify-center text-xs font-bold">
                {(user.name || 'U').slice(0, 1).toUpperCase()}
              </div>
              {(!collapsed || isMobile) && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#14263D] truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-[#5C6776] truncate">
                    {profileLabel} {t.profileSuffix}
                  </p>
                </div>
              )}
            </div>
            {(!collapsed || isMobile) && (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2.5 w-full rounded-lg border border-[#E6E1D7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A5A6E] hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
              >
                {t.logout}
              </button>
            )}
          </div>
        ) : (
          <Link
            to="/login"
            onClick={() => setMobileOpen(false)}
            className="block w-full text-center rounded-xl bg-[#2F5D8A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#244B70] transition-colors"
          >
            {collapsed && !isMobile ? t.signIn : t.nav.signInSave}
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F8F6F2] text-[#14263D] flex flex-col">
      <DisclaimerBanner />

      <div className="flex flex-1 min-h-0">
        <aside
          className={`no-print hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
            collapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          {sidebarContent(false)}
        </aside>

        {mobileOpen && (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setMobileOpen(false)}
            className="no-print fixed inset-0 z-50 lg:hidden bg-[#14263D]/30 backdrop-blur-[1px] flex"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-72 max-w-[85vw] h-full shadow-xl"
            >
              {sidebarContent(true)}
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="no-print sticky top-0 z-20 bg-[#F8F6F2]/95 backdrop-blur border-b border-[#E6E1D7] px-4 sm:px-6 lg:px-10 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={t.nav.openMenu}
                className="lg:hidden rounded-lg border border-[#E6E1D7] bg-white p-1.5 text-[#14263D] cursor-pointer"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </button>
              <Link to="/" className="lg:hidden text-base font-bold text-[#14263D]">
                {t.brandName}
              </Link>
              {user && (
                <div className="hidden lg:flex items-center gap-2 text-xs text-[#4A5A6E]">
                  <span className="h-2 w-2 rounded-full bg-[#2A8C82]" />
                  <span>{t.activeProfilePrefix}:</span>
                  <span className="font-semibold text-[#14263D]">
                    {profileLabel}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <select
                aria-label={t.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="lg:hidden rounded-lg border border-[#E6E1D7] bg-white px-2 py-1 text-xs font-semibold text-[#14263D]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native}
                  </option>
                ))}
              </select>

              {user && (
                <div ref={menuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    aria-label={t.nav.openAccountMenu}
                    className="flex items-center gap-2.5 rounded-full border border-[#E6E1D7] bg-white py-1 pl-1 pr-3 text-left hover:border-[#2F5D8A]/40 transition-colors cursor-pointer"
                  >
                    <span className="h-7 w-7 rounded-full bg-[#2A8C82] text-white flex items-center justify-center text-xs font-bold">
                      {(user.name || 'U').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden sm:inline text-xs font-semibold text-[#14263D] max-w-[140px] truncate">
                      {user.name}
                    </span>
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#E6E1D7] shadow-lg py-2 z-30"
                    >
                      <div className="px-4 py-2 border-b border-[#EFEBE3]">
                        <p className="text-xs font-bold text-[#14263D] truncate">
                          {user.name}
                        </p>
                        <p className="text-[11px] text-[#5C6776] truncate">
                          {user.email}
                        </p>
                      </div>
                      <Link
                        to="/family"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#14263D] hover:bg-[#F8F6F2]"
                      >
                        {t.nav.family}
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#14263D] hover:bg-[#F8F6F2]"
                      >
                        {t.nav.accountSettings}
                      </Link>
                      <div className="border-t border-[#EFEBE3] mt-1 pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          {t.logout}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </header>

          <div className="flex-1">{children}</div>
        </div>
      </div>

      {!hideAssistantFab && (
        <Link
          to="/assistant"
          aria-label={t.nav.askAssistantFab}
          title={t.nav.askAssistantFab}
          className="no-print fixed bottom-5 right-5 z-40 group inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#2A8C82] to-[#1E4B6E] text-white shadow-lg ring-2 ring-white/80 hover:shadow-xl hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#2A8C82] focus:ring-offset-2 transition-all"
        >
          {/* Subtle online status dot */}
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center"
          >
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
          </span>

          {/* Friendly AI Robot SVG with antenna, rounded head, bright eyes, and sparkle */}
          <svg
            className="h-7 w-7"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Antenna */}
            <path
              d="M14 5.5V8.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="14" cy="4.2" r="1.6" fill="#7FE3D6" />

            {/* Side ears */}
            <rect x="3.5" y="13.5" width="2.2" height="5" rx="1.1" fill="currentColor" fillOpacity="0.85" />
            <rect x="22.3" y="13.5" width="2.2" height="5" rx="1.1" fill="currentColor" fillOpacity="0.85" />

            {/* Rounded robot head */}
            <rect
              x="6"
              y="8.5"
              width="16"
              height="13.5"
              rx="5"
              stroke="currentColor"
              strokeWidth="1.8"
              fill="currentColor"
              fillOpacity="0.14"
            />

            {/* Distinct glowing eyes */}
            <circle cx="11" cy="14.5" r="1.6" fill="#FFFFFF" />
            <circle cx="17" cy="14.5" r="1.6" fill="#FFFFFF" />

            {/* Calm friendly smile */}
            <path
              d="M11.5 18.2C12.2 19 13.1 19.3 14 19.3C14.9 19.3 15.8 19 16.5 18.2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* Tiny AI sparkle accent */}
            <path
              d="M22.5 5.2L23.1 6.7L24.6 7.3L23.1 7.9L22.5 9.4L21.9 7.9L20.4 7.3L21.9 6.7L22.5 5.2Z"
              fill="#B9F5ED"
            />
          </svg>
        </Link>
      )}
    </div>
  )
}
