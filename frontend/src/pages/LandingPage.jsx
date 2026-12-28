import { Link } from 'react-router-dom'
import RangeBar from '../components/RangeBar.jsx'
import StatusPill from '../components/StatusPill.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { getText } from '../utils/i18n.js'

export default function LandingPage() {
  const { user, language } = useAuth()
  const t = getText(language)
  const lp = t.landing

  const sampleParams = [
    { name: language === 'te' ? 'హీమోగ్లోబిన్ (Hemoglobin)' : 'Hemoglobin', range: '13.0 - 17.0', val: '11.4', unit: 'g/dL', status: 'Low' },
    { name: language === 'te' ? 'తెల్ల రక్త కణాలు (WBC)' : 'WBC Count', range: '4,000 - 11,000', val: '7200', unit: '/uL', status: 'Normal' },
    { name: language === 'te' ? 'ఎల్‌డిఎల్ కొలెస్ట్రాల్ (LDL)' : 'LDL Cholesterol', range: '< 100', val: '138', unit: 'mg/dL', status: 'High' },
  ]

  return (
    <div className="flex-1 flex flex-col bg-[#F8F6F2] text-[#14263D]">
      <section className="border-b border-[#E6E1D7] bg-gradient-to-b from-white via-[#FBF9F6] to-[#F8F6F2]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-3.5 py-1 text-xs font-semibold text-[#2A8C82]">
              <span className="h-2 w-2 rounded-full bg-[#2A8C82]" />
              {lp.pill}
            </span>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14263D] leading-[1.12]">
              {lp.heroTitleStart}{' '}
              <span className="text-[#2F5D8A]">{lp.heroTitleAccent}</span>
            </h1>

            <p className="text-base sm:text-lg text-[#4A5A6E] leading-relaxed max-w-2xl">
              {lp.heroDesc}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center rounded-xl bg-[#2F5D8A] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#244B70] transition-colors"
                >
                  {t.openDashboard}
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-xl bg-[#2F5D8A] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#244B70] transition-colors"
                  >
                    {t.getStartedFree}
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-xl border border-[#D9D2C5] bg-white px-6 py-3 text-sm font-semibold text-[#14263D] hover:bg-[#F3EFE8] transition-colors"
                  >
                    {t.signIn}
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white border border-[#E6E1D7] shadow-md p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#EFEBE3] pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2A8C82]">
                    {lp.sampleLabel}
                  </p>
                  <h2 className="text-base font-bold text-[#14263D]">
                    {lp.sampleTitle}
                  </h2>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#2A8C82]">
                  {t.piiRedacted}
                </span>
              </div>

              <div className="space-y-3 text-sm">
                {sampleParams.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-xl bg-[#F8F6F2] px-3.5 py-3 border border-[#EAE5DC] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#14263D]">{item.name}</p>
                        <p className="text-[11px] text-[#5C6776]">
                          {lp.sampleRangeLabel}: {item.range} {item.unit}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-[#14263D]">
                          {item.val} {item.unit}
                        </p>
                        <StatusPill status={item.status} language={language} />
                      </div>
                    </div>
                    <RangeBar
                      value={item.val}
                      refRange={item.range}
                      status={item.status}
                      compact
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EBF2F8] border border-[#CFE0EE] px-3 py-2.5 text-xs text-[#244B70]">
                <span>
                  <span className="font-semibold">{lp.sampleSources}:</span> MedlinePlus, WHO
                </span>
                <span className="font-semibold">{lp.sampleDoctorReady}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-6">
        <div className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-[#EFEBE3] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 bg-[#FBF9F6]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
                {lp.whyEyebrow}
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
                {lp.whyTitle}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#4A5A6E] max-w-md">
              {lp.whySubtitle}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F6F2] border-b border-[#EFEBE3] text-xs font-semibold uppercase tracking-wider text-[#5C6776]">
                  <th className="px-6 py-3">{lp.colCapability}</th>
                  <th className="px-6 py-3 text-[#2F5D8A]">{lp.colMedexplain}</th>
                  <th className="px-6 py-3">{lp.colGeneric}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {lp.comparisonRows.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#FBF9F6]">
                    <td className="px-6 py-3.5 font-medium text-[#14263D]">
                      {row.feature}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-[#2A8C82]">
                      ✓ {row.medexplain}
                    </td>
                    <td className="px-6 py-3.5 text-[#5C6776]">{row.generic}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="rounded-2xl bg-[#14263D] text-white p-8 sm:p-10 grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7CC7BE]">
              {lp.problemEyebrow}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold leading-tight">
              {lp.problemTitle}
            </h2>
          </div>
          <p className="md:col-span-8 text-sm sm:text-base text-slate-300 leading-relaxed">
            {lp.problemBodyStart}{' '}
            <span className="font-semibold text-white">BD PC</span>{' '}
            {lp.problemBodyMid}{' '}
            <span className="font-semibold text-white">HS SOS</span>{' '}
            {lp.problemBodyEnd}
          </p>
        </div>
      </section>

      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            {lp.howEyebrow}
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            {lp.howTitle}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {lp.steps.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-white border border-[#E6E1D7] p-6 shadow-xs"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF2F8] border border-[#CFE0EE] text-sm font-bold text-[#2F5D8A]">
                {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-[#14263D]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-[#4A5A6E] leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border-t border-[#E6E1D7] py-14">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
              {lp.featuresEyebrow}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
              {lp.featuresTitle}
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lp.features.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl bg-[#F8F6F2] border border-[#E6E1D7] p-5 hover:border-[#2F5D8A]/40 transition-colors"
              >
                <div className="h-1.5 w-8 rounded-full bg-[#2A8C82] mb-3" />
                <h3 className="text-base font-bold text-[#14263D]">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm text-[#4A5A6E] leading-relaxed">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-2xl bg-[#EBF2F8] border border-[#CFE0EE] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-[#14263D]">
                {lp.ctaTitle}
              </h3>
              <p className="text-sm text-[#4A5A6E] mt-1">{lp.ctaDesc}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to={user ? '/dashboard' : '/login'}
                className="rounded-xl bg-[#2F5D8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] transition-colors"
              >
                {user ? t.openDashboard : t.signIn}
              </Link>
              {!user && (
                <Link
                  to="/register"
                  className="rounded-xl border border-[#2F5D8A]/30 bg-white px-5 py-2.5 text-sm font-semibold text-[#2F5D8A] hover:bg-[#F8F6F2] transition-colors"
                >
                  {lp.createFreeAccount}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E6E1D7] bg-[#F8F6F2] py-6 text-center text-xs text-[#5C6776] px-4">
        {lp.footer}
      </footer>
    </div>
  )
}
