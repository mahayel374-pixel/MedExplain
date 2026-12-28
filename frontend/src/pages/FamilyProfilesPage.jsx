import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getText } from '../utils/i18n.js'

const RELATION_KEYS = ['Mother', 'Father', 'Spouse', 'Child', 'Grandparent', 'Family']

export default function FamilyProfilesPage() {
  const {
    profiles,
    activeProfileId,
    profileError,
    switchProfile,
    createProfile,
    deleteProfile,
    language,
  } = useAuth()

  const t = getText(language)
  const fp = t.familyPage

  const [name, setName] = useState('')
  const [relation, setRelation] = useState('Family')
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState(null)

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      await createProfile(name, relation)
      setName('')
      setRelation('Family')
    } catch {
      // handled by context
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
          {fp.eyebrow}
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
          {fp.title}
        </h1>
        <p className="text-sm text-[#4A5A6E] mt-1">{fp.subtitle}</p>
      </div>

      {profileError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
          {profileError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 grid gap-4 sm:grid-cols-2 content-start">
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfileId
            const relLabel = fp.relations[profile.relation] || profile.relation || fp.relations.Family
            return (
              <div
                key={profile.id}
                className={`rounded-2xl border p-5 bg-white shadow-xs space-y-4 ${
                  isActive ? 'border-[#2F5D8A] ring-2 ring-[#2F5D8A]/10' : 'border-[#E6E1D7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-white ${
                        isActive ? 'bg-[#2F5D8A]' : 'bg-[#2A8C82]'
                      }`}
                    >
                      {(profile.name || 'P').slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-base font-bold text-[#14263D]">
                        {profile.name}
                      </p>
                      <p className="text-xs text-[#5C6776]">{relLabel}</p>
                    </div>
                  </div>
                  {isActive && (
                    <span className="rounded-full bg-[#EBF2F8] border border-[#CFE0EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F5D8A]">
                      {fp.activeBadge}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFEBE3]">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => switchProfile(profile.id)}
                      className="rounded-lg bg-[#2F5D8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70] cursor-pointer"
                    >
                      {fp.switchBtn}
                    </button>
                  )}
                  <Link
                    to="/reports"
                    onClick={() => switchProfile(profile.id)}
                    className="rounded-lg border border-[#E6E1D7] px-3 py-1.5 text-xs font-semibold text-[#4A5A6E] hover:bg-[#F8F6F2]"
                  >
                    {fp.viewDocsBtn}
                  </Link>
                  {profiles.length > 1 && (
                    confirmId === profile.id ? (
                      <span className="ml-auto inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProfile(profile.id)
                            setConfirmId(null)
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          {t.confirm}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="text-xs text-[#5C6776] px-1 cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(profile.id)}
                        className="ml-auto text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                      >
                        {t.delete}
                      </button>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 h-fit">
          <h2 className="text-base font-bold text-[#14263D]">{fp.addTitle}</h2>
          <p className="text-xs text-[#5C6776] mt-1">{fp.addDesc}</p>

          <form onSubmit={handleAdd} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                {fp.nameLabel}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={fp.namePlaceholder}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2.5 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14263D] mb-1">
                {fp.relationLabel}
              </label>
              <select
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3.5 py-2.5 text-sm focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
              >
                {RELATION_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {fp.relations[key]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#2F5D8A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
            >
              {saving ? fp.creatingBtn : fp.createBtn}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
