import { Link } from 'react-router-dom'
import RangeBar from '../components/RangeBar.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const STEPS = [
  {
    step: '01',
    title: 'Upload Your Report',
    description:
      'Upload a digital PDF, scanned PDF, or JPG/PNG photo (Groq Vision OCR). Names, phones, emails, addresses, and lab IDs are masked before AI processing.',
  },
  {
    step: '02',
    title: 'Review Clear Parameter Checks',
    description:
      'Values are checked deterministically against printed lab ranges with visual range bars and Normal, High, Low, or Needs Verification badges.',
  },
  {
    step: '03',
    title: 'Ask Questions & Prep for Your Visit',
    description:
      'Chat in 8 Indian & English languages with MedlinePlus, NIH & WHO citations, compare before-vs-after reports, and export a Doctor Prep PDF.',
  },
]

const FEATURES = [
  {
    title: 'Trusted RAG Citations (MedlinePlus, NIH, WHO)',
    description:
      'Every assistant response cites authoritative public health references with clickable links — calm, grounded education without guesswork.',
  },
  {
    title: 'Privacy-First PII Auto-Redact',
    description:
      'Patient names, doctor names, DOBs, emails, phone numbers, Aadhaar-style IDs, lab IDs, and addresses are masked before AI or Langfuse tracing.',
  },
  {
    title: 'Multilingual Voice & Instant Switching',
    description:
      'Supports English, తెలుగు, हिन्दी, தமிழ், ಕನ್ನಡ, മലയാളം, मराठी & اردو preferences, with seamless English/Telugu report & chat translation plus Read Aloud.',
  },
  {
    title: 'Before vs. After Report Comparison',
    description:
      'Compare any two saved reports side-by-side to see what improved, stayed stable, or needs clarification — flagging unit or range shifts.',
  },
  {
    title: 'Family Sub-Profiles (Strict Isolation)',
    description:
      'Keep records separated for Self, Amma, Nanna, and loved ones. Switching profiles clears active report and chat state cleanly.',
  },
  {
    title: 'Pre-Visit Doctor Prep Card PDF',
    description:
      'Download a clean summary with out-of-range markers, trend notes, and focused questions tailored for your next appointment.',
  },
]

const COMPARISON_ROWS = [
  {
    feature: 'PII Auto-Redaction before AI & tracing',
    medexplain: 'Built-in automatically',
    generic: 'Manual editing required',
  },
  {
    feature: 'Trusted Medical Citations (MedlinePlus / NIH / WHO)',
    medexplain: 'Clickable RAG source badges',
    generic: 'Generic / ungrounded responses',
  },
  {
    feature: 'Lab Range Verification & Visual Range Bars',
    medexplain: 'Deterministic check + bar',
    generic: 'Text estimate only',
  },
  {
    feature: 'Family Sub-Profiles & Before/After Comparison',
    medexplain: 'Isolated profiles + Trends',
    generic: 'Mixed single chat thread',
  },
  {
    feature: 'Pre-Visit Doctor Prep Card PDF Export',
    medexplain: 'One-click printable PDF',
    generic: 'Copy-paste plain text',
  },
  {
    feature: 'Multilingual Indian Languages + Voice Q&A',
    medexplain: 'Whisper + gTTS integrated',
    generic: 'No dedicated report UI',
  },
]

export default function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="flex-1 flex flex-col bg-[#F8F6F2] text-[#14263D]">
      {/* Hero */}
      <section className="border-b border-[#E6E1D7] bg-gradient-to-b from-white via-[#FBF9F6] to-[#F8F6F2]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-3.5 py-1 text-xs font-semibold text-[#2A8C82]">
              <span className="h-2 w-2 rounded-full bg-[#2A8C82]" />
              Calm Healthcare Education &middot; MedlinePlus / NIH / WHO Grounded
            </span>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14263D] leading-[1.12]">
              Understand your lab reports with{' '}
              <span className="text-[#2F5D8A]">clarity and calm.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#4A5A6E] leading-relaxed max-w-2xl">
              Medical PDFs are packed with dense abbreviations, units, and
              shifting lab ranges. MedExplain turns reports into structured,
              privacy-preserving patient education with trusted citations, trend
              comparisons, and multilingual voice support.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center rounded-xl bg-[#2F5D8A] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#244B70] transition-colors"
                >
                  Open Health Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-xl bg-[#2F5D8A] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#244B70] transition-colors"
                  >
                    Get Started Free
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-xl border border-[#D9D2C5] bg-white px-6 py-3 text-sm font-semibold text-[#14263D] hover:bg-[#F3EFE8] transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-[#2A8C82] hover:text-[#216E66] transition-colors"
                  >
                    Explore Demo Dashboard &rarr;
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Sample Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white border border-[#E6E1D7] shadow-md p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#EFEBE3] pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2A8C82]">
                    Sample Preview
                  </p>
                  <h2 className="text-base font-bold text-[#14263D]">
                    Complete Blood Count (CBC)
                  </h2>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#2A8C82]">
                  PII Redacted
                </span>
              </div>

              <div className="space-y-3 text-sm">
                {[
                  {
                    name: 'Hemoglobin',
                    range: '13.0 - 17.0',
                    val: '11.4',
                    unit: 'g/dL',
                    status: 'Low',
                    pill: 'bg-rose-50 border-rose-200 text-rose-700',
                  },
                  {
                    name: 'WBC Count',
                    range: '4,000 - 11,000',
                    val: '7200',
                    unit: '/uL',
                    status: 'Normal',
                    pill: 'bg-emerald-50 border-emerald-200 text-emerald-700',
                  },
                  {
                    name: 'LDL Cholesterol',
                    range: '< 100',
                    val: '138',
                    unit: 'mg/dL',
                    status: 'High',
                    pill: 'bg-amber-50 border-amber-200 text-amber-800',
                  },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="rounded-xl bg-[#F8F6F2] px-3.5 py-3 border border-[#EAE5DC] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#14263D]">{item.name}</p>
                        <p className="text-[11px] text-[#5C6776]">
                          Range: {item.range} {item.unit}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-[#14263D]">
                          {item.val} {item.unit}
                        </p>
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${item.pill}`}
                        >
                          {item.status}
                        </span>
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
                  <span className="font-semibold">Sources:</span> MedlinePlus, WHO
                </span>
                <span className="font-semibold">Doctor Prep Ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why MedExplain */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-6">
        <div className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-[#EFEBE3] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 bg-[#FBF9F6]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
                Purpose-Built Healthcare Workspace
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
                Why MedExplain?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#4A5A6E] max-w-md">
              General AI tools aren&apos;t built for sensitive lab reports,
              multilingual families, or repeatable clinical range verification.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F6F2] border-b border-[#EFEBE3] text-xs font-semibold uppercase tracking-wider text-[#5C6776]">
                  <th className="px-6 py-3">Capability</th>
                  <th className="px-6 py-3 text-[#2F5D8A]">MedExplain</th>
                  <th className="px-6 py-3">Generic AI Tools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {COMPARISON_ROWS.map((row) => (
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

      {/* Problem Statement */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="rounded-2xl bg-[#14263D] text-white p-8 sm:p-10 grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7CC7BE]">
              The Problem
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold leading-tight">
              Waiting for an appointment shouldn&apos;t mean guessing what your
              numbers mean.
            </h2>
          </div>
          <p className="md:col-span-8 text-sm sm:text-base text-slate-300 leading-relaxed">
            Patients often receive PDFs filled with medical jargon, prescription
            codes like <span className="font-semibold text-white">BD PC</span>{' '}
            or <span className="font-semibold text-white">HS SOS</span>, and
            changing lab ranges across clinics — often only in English.
            MedExplain bridges that gap with calm, structured,
            privacy-preserving education that always keeps your doctor in the
            loop.
          </p>
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            How It Works
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            From dense lab PDF to doctor-ready summary in 3 steps
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((item) => (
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

      {/* Features */}
      <section className="bg-white border-t border-[#E6E1D7] py-14">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
              Built for Patients &amp; Families
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
              Calm, organized tools for every stage of a health checkup
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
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
                Ready to explore the health dashboard?
              </h3>
              <p className="text-sm text-[#4A5A6E] mt-1">
                Open your workspace and click <strong>Load Demo Data</strong> to
                test trends, before-vs-after comparisons, citations, and Doctor
                Prep PDFs instantly.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/dashboard"
                className="rounded-xl bg-[#2F5D8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] transition-colors"
              >
                Open Dashboard
              </Link>
              {!user && (
                <Link
                  to="/register"
                  className="rounded-xl border border-[#2F5D8A]/30 bg-white px-5 py-2.5 text-sm font-semibold text-[#2F5D8A] hover:bg-[#F8F6F2] transition-colors"
                >
                  Create Free Account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E6E1D7] bg-[#F8F6F2] py-6 text-center text-xs text-[#5C6776] px-4">
        MedExplain is an educational patient support platform — not a medical
        device or diagnostic tool. Always consult a qualified healthcare
        professional.
      </footer>
    </div>
  )
}
