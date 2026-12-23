import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const STEPS = [
  {
    step: '01',
    title: 'Upload Your Report',
    description:
      'Drop a digital PDF lab report (JPG/PNG OCR coming next). Personal details like names, phone numbers, emails, addresses, and IDs are masked first.',
  },
  {
    step: '02',
    title: 'Review Plain-Language Breakdown',
    description:
      'Every parameter is checked deterministically against its printed lab range — labeled Normal, High, Low, or Needs Verification — with simple explanations.',
  },
  {
    step: '03',
    title: 'Ask Questions & Prepare for Your Visit',
    description:
      'Chat in English or తెలుగు with voice support, listen with Read Aloud, track past report trends, and download a Pre-Visit Doctor Prep PDF.',
  },
]

const FEATURES = [
  {
    title: 'English & తెలుగు Multilingual Support',
    description:
      'Ask follow-up questions in English or Telugu script, decode prescription shorthand in both languages, and listen to summaries read aloud.',
  },
  {
    title: 'Privacy-First PII Auto-Redact',
    description:
      'Patient names, doctor names, DOBs, phone numbers, emails, Aadhaar-style IDs, lab IDs, and addresses are masked before AI or tracing calls.',
  },
  {
    title: 'Lab Parameter Breakdown & Glossary',
    description:
      'Deterministic range checking paired with calm, click-to-explain glossary cards for Hemoglobin, TSH, Creatinine, Lipid markers, and more.',
  },
  {
    title: 'FAISS RAG Chatbot + Voice Input',
    description:
      'Answers stay grounded in curated medical definitions and your redacted report, citing sources with optional Whisper voice transcription.',
  },
  {
    title: 'Family Sub-Profiles & Trend Charts',
    description:
      'Keep reports separated for Self, Amma, Nanna, and loved ones. Compare values over time with unit and lab-range difference warnings.',
  },
  {
    title: 'Pre-Visit Doctor Prep Card PDF',
    description:
      'Export a clean patient-friendly summary highlighting out-of-range markers, historical trend notes, and 3–4 focused questions for your doctor.',
  },
]

export default function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50/90 via-cyan-50/40 to-slate-50 border-b border-slate-200/70">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24 grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-teal-200 px-3.5 py-1 text-xs font-semibold text-teal-800 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              GenAI Medical Report Education &middot; English &amp; తెలుగు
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
              safely, ask follow-up questions by text or voice, and walk into
              every doctor visit prepared — without diagnosing or storing
              unredacted identifiers.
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
                    Try Demo Upload &rarr;
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white border border-slate-200 shadow-lg p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-900">Hemoglobin</p>
                    <p className="text-xs text-slate-500">Range: 13.0 - 17.0 g/dL</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">11.8 g/dL</p>
                    <span className="inline-block rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      Low
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-900">WBC Count</p>
                    <p className="text-xs text-slate-500">Range: 4,000 - 11,000 /uL</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">7,200 /uL</p>
                    <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Normal
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-900">LDL Cholesterol</p>
                    <p className="text-xs text-slate-500">Range: &lt; 100 mg/dL</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">138 mg/dL</p>
                    <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      High
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs text-teal-900">
                <span className="font-semibold">Doctor Prep Tip:</span> Bring
                this summary to discuss how these markers relate to your health
                and whether repeat testing is helpful.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Statement */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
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
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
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
              className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm"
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
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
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
                className="rounded-2xl bg-slate-50 border border-slate-200 p-5"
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
                Ready to review a report clearly?
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Create a free account for family profiles and history, or try a
                single upload right away.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
              >
                {user ? 'Go to Dashboard' : 'Create Free Account'}
              </Link>
              <Link
                to="/dashboard"
                className="rounded-xl border border-teal-300 bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100/60 transition-colors"
              >
                Upload a Report
              </Link>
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
