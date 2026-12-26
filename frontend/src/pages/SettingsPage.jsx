import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { SUPPORTED_LANGUAGES } from '../utils/i18n.js'

const WEARABLE_DEVICES = [
  {
    name: 'Apple Watch',
    desc: 'Sync resting heart rate, sleep duration, and activity summaries.',
    status: 'Planned / Ready to Connect',
  },
  {
    name: 'Wear OS Smartwatches',
    desc: 'Connect compatible Android smartwatches via Health Connect.',
    status: 'Planned / Ready to Connect',
  },
  {
    name: 'Fitness Trackers',
    desc: 'Import daily steps and wellness context from Fitbit / Garmin.',
    status: 'Planned / Ready to Connect',
  },
]

function ToggleRow({ label, description, checked, onChange, badge }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-[#F0ECE4] last:border-b-0">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-[#14263D]">{label}</p>
          {badge && (
            <span className="rounded-full bg-[#F3EFE8] border border-[#E6E1D7] px-2 py-0.5 text-[10px] font-semibold text-[#5C6776]">
              {badge}
            </span>
          )}
        </div>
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
  const [pinLockPreview, setPinLockPreview] = useState(false)
  const [biometricPreview, setBiometricPreview] = useState(false)

  const [medicineReminders, setMedicineReminders] = useState(false)
  const [hydrationReminders, setHydrationReminders] = useState(false)
  const [nutritionReminders, setNutritionReminders] = useState(false)
  const [activityReminders, setActivityReminders] = useState(false)
  const [pushEnabled, setPushEnabled] = useState(false)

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
    if (typeof s.remember_login === 'boolean') setRememberLogin(s.remember_login)
    if (typeof s.pin_lock === 'boolean') setPinLockPreview(s.pin_lock)
    if (typeof s.biometric_lock === 'boolean') setBiometricPreview(s.biometric_lock)
    if (typeof s.medicine_reminders === 'boolean') setMedicineReminders(s.medicine_reminders)
    if (typeof s.hydration_reminders === 'boolean') setHydrationReminders(s.hydration_reminders)
    if (typeof s.nutrition_reminders === 'boolean') setNutritionReminders(s.nutrition_reminders)
    if (typeof s.activity_reminders === 'boolean') setActivityReminders(s.activity_reminders)
    if (typeof s.push_enabled === 'boolean') setPushEnabled(s.push_enabled)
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
          pin_lock: pinLockPreview,
          biometric_lock: biometricPreview,
          medicine_reminders: medicineReminders,
          hydration_reminders: hydrationReminders,
          nutrition_reminders: nutritionReminders,
          activity_reminders: activityReminders,
          push_enabled: pushEnabled,
        },
      })
      setMessage('Account and preferences saved.')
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
          Manage your profile (email only — no phone number stored), security
          preferences, reminders, and planned device integrations.
        </p>
      </div>

      {!user && (
        <div className="rounded-2xl bg-[#EBF2F8] border border-[#CFE0EE] p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#14263D]">
            Sign in to save your profile details and notification preferences to
            your account.
          </p>
          <Link
            to="/login"
            className="rounded-xl bg-[#2F5D8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#244B70]"
          >
            Sign In / Register
          </Link>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Information (Email only, NO phone number) */}
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 space-y-4">
          <h2 className="text-base font-bold text-[#14263D]">
            Profile Information
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                Full Name
              </label>
              <input
                type="text"
                disabled={!user}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                Email Address (Read-only)
              </label>
              <input
                type="email"
                readOnly
                value={user?.email || 'Not signed in'}
                className="w-full rounded-xl border border-[#E6E1D7] bg-[#F3EFE8] px-3.5 py-2 text-sm text-[#5C6776]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                Preferred Language
              </label>
              <select
                disabled={!user}
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm disabled:opacity-60"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native} — {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                City
              </label>
              <input
                type="text"
                disabled={!user}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Hyderabad"
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                Country
              </label>
              <input
                type="text"
                disabled={!user}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g., India"
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14263D] mb-1">
                  Gender
                </label>
                <select
                  disabled={!user}
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-2.5 py-2 text-sm disabled:opacity-60"
                >
                  <option value="">Select</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14263D] mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  disabled={!user}
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-2.5 py-2 text-sm disabled:opacity-60"
                />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#738091]">
            Privacy guarantee: MedExplain does not ask for or store phone
            numbers on your account profile.
          </p>
        </section>

        {/* Security Settings */}
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6">
          <h2 className="text-base font-bold text-[#14263D] mb-2">
            Security &amp; Account Recovery
          </h2>
          <ToggleRow
            label="Remember login on this device"
            description="Keep your session active in this browser until you sign out."
            checked={rememberLogin}
            onChange={setRememberLogin}
          />
          <ToggleRow
            label="App PIN lock"
            description="Require a 4-digit PIN before opening saved health reports."
            checked={pinLockPreview}
            onChange={setPinLockPreview}
            badge="UI Preview"
          />
          <ToggleRow
            label="Biometric unlock"
            description="Use Face ID / fingerprint authentication on supported devices."
            checked={biometricPreview}
            onChange={setBiometricPreview}
            badge="UI Preview"
          />
          <div className="mt-4 rounded-xl bg-[#F8F6F2] border border-[#EAE5DC] p-3.5 text-xs text-[#4A5A6E]">
            <strong>Account Recovery:</strong> Email-based password reset links
            are planned for a future release. Keep your registered email
            address active.
          </div>
        </section>

        {/* Notification Settings */}
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6">
          <h2 className="text-base font-bold text-[#14263D] mb-2">
            Notification &amp; Reminder Preferences
          </h2>
          <ToggleRow
            label="Medicine reminders"
            description="Gentle schedule nudges aligned with your prescription notes."
            checked={medicineReminders}
            onChange={setMedicineReminders}
            badge="Coming Soon"
          />
          <ToggleRow
            label="Hydration reminders"
            description="Daily water-intake reminders."
            checked={hydrationReminders}
            onChange={setHydrationReminders}
            badge="Coming Soon"
          />
          <ToggleRow
            label="Nutrition reminders"
            description="Balanced meal check-in prompts."
            checked={nutritionReminders}
            onChange={setNutritionReminders}
            badge="Coming Soon"
          />
          <ToggleRow
            label="Activity reminders"
            description="Light movement and walking nudges."
            checked={activityReminders}
            onChange={setActivityReminders}
            badge="Coming Soon"
          />
          <ToggleRow
            label="Push notifications"
            description="Deliver enabled reminders to your browser or phone."
            checked={pushEnabled}
            onChange={setPushEnabled}
            badge="UI Preview"
          />
        </section>

        {message && (
          <div className="rounded-xl bg-[#ECF6F4] border border-[#CFE7E3] px-4 py-2.5 text-xs font-semibold text-[#2A8C82]">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        {user && (
          <div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#2F5D8A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>

      {/* Connected Devices */}
      <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#14263D]">
            Connected Devices &amp; Wearables
          </h2>
          <p className="text-xs text-[#5C6776] mt-0.5">
            Device sync is not live yet — these cards indicate planned
            integrations.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {WEARABLE_DEVICES.map((device) => (
            <div
              key={device.name}
              className="rounded-xl bg-[#F8F6F2] border border-[#EAE5DC] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <p className="text-sm font-bold text-[#14263D]">
                  {device.name}
                </p>
                <p className="text-xs text-[#5C6776] mt-1">{device.desc}</p>
              </div>
              <span className="inline-flex w-fit rounded-full bg-white border border-[#E6E1D7] px-2.5 py-0.5 text-[10px] font-semibold text-[#2F5D8A]">
                {device.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
