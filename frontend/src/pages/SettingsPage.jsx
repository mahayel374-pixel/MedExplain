import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { SUPPORTED_LANGUAGES } from '../utils/i18n.js'

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-[#F0ECE4] last:border-b-0">
      <div>
        <p className="text-sm font-semibold text-[#14263D]">{label}</p>
        <p className="text-xs text-[#5C6776] mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer ${
          checked ? 'bg-[#2A8C82]' : 'bg-[#D9D2C5]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  )
}

export default function SettingsPage() {
  const { user, language, updateAccount } = useAuth()

  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [gender, setGender] = useState('')
  const [dob, setDob] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState(language)
  const [rememberLogin, setRememberLogin] = useState(true)

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    setName(user.name || '')
    setCity(user.city || '')
    setCountry(user.country || '')
    setGender(user.gender || '')
    setDob(user.dob || '')
    setPreferredLanguage(user.preferred_language || language)

    const s = user.settings || {}
    if (typeof s.remember_login === 'boolean') {
      setRememberLogin(s.remember_login)
    }
  }, [user, language])

  const handleSave = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')
    try {
      await updateAccount({
        name,
        city,
        country,
        gender,
        dob,
        preferred_language: preferredLanguage,
        settings: {
          remember_login: rememberLogin,
        },
      })
      setMessage('Account and privacy settings saved.')
    } catch (err) {
      setError(err.message || 'Could not save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
          Account &amp; Privacy
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
          Settings
        </h1>
        <p className="text-sm text-[#4A5A6E] mt-1">
          Manage your account profile (email only — no phone number stored),
          preferred language, session persistence, and privacy controls.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Account Information (Email only, NO phone number) */}
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 space-y-4">
          <h2 className="text-base font-bold text-[#14263D]">
            Account Information
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                Email Address (Read-only)
              </label>
              <input
                id="settings-email"
                type="email"
                readOnly
                value={user?.email || ''}
                className="w-full rounded-xl border border-[#E6E1D7] bg-[#F3EFE8] px-3.5 py-2 text-sm text-[#5C6776]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-language"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                Preferred Language
              </label>
              <select
                id="settings-language"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native} — {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-city"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                City
              </label>
              <input
                id="settings-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Hyderabad"
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="settings-country"
                className="block text-xs font-semibold text-[#14263D] mb-1"
              >
                Country
              </label>
              <input
                id="settings-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g., India"
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-gender"
                  className="block text-xs font-semibold text-[#14263D] mb-1"
                >
                  Gender
                </label>
                <select
                  id="settings-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-2.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
                >
                  <option value="">Select</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="settings-dob"
                  className="block text-xs font-semibold text-[#14263D] mb-1"
                >
                  Date of Birth
                </label>
                <input
                  id="settings-dob"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-2.5 py-2 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#738091]">
            Privacy guarantee: MedExplain does not ask for or store phone
            numbers on your account profile.
          </p>
        </section>

        {/* Session Persistence */}
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6">
          <h2 className="text-base font-bold text-[#14263D] mb-2">
            Session Preferences
          </h2>
          <ToggleRow
            label="Remember login on this device"
            description="Keep your session preference saved on your account until you sign out."
            checked={rememberLogin}
            onChange={setRememberLogin}
          />
        </section>

        {message && (
          <div
            role="status"
            className="rounded-xl bg-[#ECF6F4] border border-[#CFE7E3] px-4 py-2.5 text-xs font-semibold text-[#2A8C82]"
          >
            {message}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800"
          >
            {error}
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#2F5D8A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Privacy & Data Deletion */}
      <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#14263D]">
            Privacy &amp; Data Controls
          </h2>
          <p className="text-sm text-[#4A5A6E] mt-1 leading-relaxed">
            Before any uploaded text or chat question is sent to Groq or traced
            in Langfuse, MedExplain automatically masks names, doctor names,
            emails, phone numbers, addresses, DOBs, Aadhaar-style IDs, and lab
            IDs.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[#F8F6F2] border border-[#EAE5DC] p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#14263D]">
                Delete Saved Reports
              </p>
              <p className="text-xs text-[#5C6776] mt-1">
                Permanently remove individual medical reports and evict their
                indexed search chunks from the current session.
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex w-fit rounded-lg border border-[#D9D2C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14263D] hover:bg-[#F3EFE8]"
            >
              Manage in My Reports &rarr;
            </Link>
          </div>

          <div className="rounded-xl bg-[#F8F6F2] border border-[#EAE5DC] p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#14263D]">
                Delete Family Sub-Profiles
              </p>
              <p className="text-xs text-[#5C6776] mt-1">
                Removing a family sub-profile deletes all saved reports linked
                to that profile (at least one profile must remain).
              </p>
            </div>
            <Link
              to="/family"
              className="inline-flex w-fit rounded-lg border border-[#D9D2C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14263D] hover:bg-[#F3EFE8]"
            >
              Manage in Family Profiles &rarr;
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
