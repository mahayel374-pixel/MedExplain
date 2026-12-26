import { Link } from 'react-router-dom'
import RangeBar from '../components/RangeBar.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const STEPS = [
  {
    step: '01',
    title: 'Upload Your Report',
    description:
      'Upload a digital PDF, scanned PDF, or JPG/PNG photo (Groq Vision OCR). Personal identifiers are masked before AI processing.',
  },
  {
    step: '02',
    title: 'Review Plain-Language Breakdown',
    description:
      'Every parameter is checked deterministically against its printed lab range with visual range bars and Normal, High, Low, or Needs Verification pills.',
  },
  {
    step: '03',
    title: 'Ask Questions & Prepare for Your Visit',
    description:
      'Chat in English or తెలుగు with MedlinePlus, NIH & WHO citations, listen with Read Aloud, track past trends, and export a Pre-Visit Doctor Prep PDF.',
  },
]

const FEATURES = [
  {
    title: 'Trusted RAG Citations (MedlinePlus, NIH, WHO)',
    description:
      'Every chatbot reply cites authoritative public health references with clickable source badges — never unverified guesswork.',
  },
  {
    title: 'Privacy-First PII Auto-Redact',
    description:
      'Patient names, doctor names, DOBs, phone numbers, emails, Aadhaar-style IDs, lab IDs, and addresses are masked before AI or Langfuse tracing.',
  },
  {
    title: 'English & తెలుగు Voice + Seamless Switch',
    description:
      'Switch between English and Telugu anytime — summaries, doctor prep questions, glossary cards, chatbot replies, and Read Aloud audio stay aligned.',
  },
  {
    title: 'Visual Lab Range Bars & Glossary',
    description:
      'See exactly where each number lands inside the printed lab range, and click any test name for a plain-language glossary card.',
  },
  {
    title: 'Family Sub-Profiles & Trend Charts',
    description:
      'Keep reports cleanly isolated for Self, Amma, Nanna, and loved ones. Compare lab values across dates with unit/range difference warnings.',
  },
  {
    title: 'Pre-Visit Doctor Prep Card PDF',
    description:
      'Export a clean patient-friendly summary highlighting out-of-range markers, historical trend notes, and focused questions for your doctor.',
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
    medexplain: 'Deterministic math check + bar',
    generic: 'Text estimate only',
  },
  {
    feature: 'Family Sub-Profiles & Historical Trend Charts',
    medexplain: 'Isolated profiles + Recharts',
    generic: 'Mixed single chat thread',
  },
  {
    feature: 'Pre-Visit Doctor Prep Card PDF Export',
    medexplain: 'One-click downloadable PDF',
    generic: 'Copy-paste plain text',
  },
  {
    feature: 'Bilingual English / తెలుగు + Voice Q&A + Read Aloud',
    medexplain: 'Built-in Whisper + gTTS sync',
    generic: 'No dedicated report UI',
  },
]

export default function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50/90 via-cyan-50/40 to-slate-50 border-b border-slate-200/70">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-20 grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-teal-200 px-3.5 py-1 text-xs font-semibold text-teal-800 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              GenAI Medical Report Education &middot; MedlinePlus / NIH / WHO Grounded
            </span>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Understand your lab reports in{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-cyan-600">
                calm, plain language.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Medical reports are packed with abbreviations, units, and dense
              tables. MedExplain helps patients and caregivers read lab values
              safely, ask follow-up questions in English or తెలుగు with cited
              sources, and walk into every doctor visit prepared.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
                >
                  Open Patient Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
                  >
                    Get Started Free
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-teal-700 hover:text-teal-900 transition-colors"
                  >
                    Try Demo Dashboard &rarr;
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Preview Card with Visual Range Bars */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white border border-slate-200 shadow-lg p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                    Sample Preview
                  </p>
                  <h2 className="text-base font-bold text-slate-900">
                    Complete Blood Count (CBC)
                  </h2>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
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
                    className="rounded-xl bg-slate-50 px-3.5 py-3 border border-slate-100 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="text-[11px] text-slate-500">
                          Range: {item.range} {item.unit}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-slate-900">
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

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50 border border-teal-200 px-3 py-2.5 text-xs text-teal-900">
                <span>
                  <span className="font-semibold">Sources:</span> MedlinePlus, WHO
                </span>
                <span className="font-semibold text-teal-700">Doctor Prep Ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why MedExplain */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-6">
        <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 bg-gradient-to-r from-slate-50 to-teal-50/40">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Purpose-Built Healthcare UX
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
                Why MedExplain?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md">
              General AI tools aren&apos;t built for sensitive lab reports,
              multilingual families, or repeatable clinical verification.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3">Capability</th>
                  <th className="px-6 py-3 text-teal-800">MedExplain</th>
                  <th className="px-6 py-3 text-slate-500">Generic AI Tools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {row.feature}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-teal-700">
                      ✓ {row.medexplain}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {row.generic}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Problem Statement */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="rounded-3xl bg-slate-900 text-white p-8 sm:p-10 grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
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
            shifting lab ranges across clinics — often only in English. Searching
            raw symptoms online fuels anxiety and misinformation. MedExplain
            bridges that gap with calm, structured, privacy-preserving patient
            education that always keeps your doctor in the loop.
          </p>
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            How It Works
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
            From dense lab PDF to doctor-ready summary in 3 steps
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 border border-teal-200 text-sm font-bold text-teal-700">
                {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="bg-white border-t border-slate-200 py-14">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Built for Patients &amp; Families
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
              Everything you need for safe, understandable health records
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-5 hover:border-teal-300 transition-colors"
              >
                <div className="h-2 w-8 rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 mb-3" />
                <h3 className="text-base font-bold text-slate-900">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-2xl bg-teal-50 border border-teal-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Ready to explore a full multi-report demo?
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Open the Dashboard and click <strong>Load Demo Data</strong> to
                preview range bars, citations, trends, and Doctor Prep Cards
                instantly.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/dashboard"
                className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
              >
                Open Dashboard
              </Link>
              {!user && (
                <Link
                  to="/register"
                  className="rounded-xl border border-teal-300 bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100/60 transition-colors"
                >
                  Create Free Account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500 px-4">
        MedExplain is an educational patient support platform — not a medical
        device or diagnostic tool. Always consult a qualified healthcare
        professional.
      </footer>
    </div>
  )
}
