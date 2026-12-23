import { formatDisplayValue, normalizeStatus } from '../utils/formatters.js'
import { getText } from '../utils/i18n.js'
import StatusPill from './StatusPill.jsx'

export function buildDoctorQuestions(parameters) {
  const flagged = parameters
    .filter((p) => {
      const s = normalizeStatus(p.status)
      return s === 'High' || s === 'Low'
    })
    .map((p) => p.test_name)
    .filter(Boolean)

  const questions = []
  if (flagged.length > 0) {
    questions.push(
      `My report flags ${flagged.slice(0, 3).join(', ')} outside the lab range — how do these relate to my overall health and symptoms?`
    )
    questions.push(
      'Should any of these tests be repeated after a period of time to monitor changes?'
    )
  } else {
    questions.push(
      'All listed numeric parameters appear within their lab ranges — are there any routine follow-ups I should plan?'
    )
  }
  questions.push(
    'Are there general diet, hydration, sleep, or lifestyle factors that commonly influence these markers?'
  )
  questions.push(
    'Do any current medications or supplements affect how these test values are interpreted?'
  )
  return questions.slice(0, 4)
}

export default function DoctorPrepCard({
  parameters = [],
  trendNote = '',
  language = 'en',
  translatedQuestions = null,
  translatedTrendNote = null,
  parameterDisplayMap = {},
}) {
  const t = getText(language)
  const flagged = parameters.filter((p) => {
    const s = normalizeStatus(p.status)
    return s === 'High' || s === 'Low'
  })
  const questions =
    language === 'te' && Array.isArray(translatedQuestions) && translatedQuestions.length > 0
      ? translatedQuestions
      : buildDoctorQuestions(parameters)
  const activeTrendNote =
    language === 'te' && translatedTrendNote ? translatedTrendNote : trendNote

  return (
    <section className="rounded-2xl bg-gradient-to-br from-teal-50 via-white to-cyan-50/70 border border-teal-200 border-l-4 border-l-teal-600 shadow-sm p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {t.appointmentReady}
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-slate-900">
            {t.doctorPrepTitle}
          </h3>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-white border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
          {flagged.length > 0 ? t.outOfRange(flagged.length) : t.noFlags}
        </span>
      </div>

      {flagged.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {flagged.slice(0, 6).map((p, idx) => (
            <div
              key={`${p.test_name}-${idx}`}
              className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs"
            >
              <span className="font-semibold text-slate-900">
                {language === 'te' && parameterDisplayMap[p.test_name]?.display_name
                  ? parameterDisplayMap[p.test_name].display_name
                  : p.test_name}
              </span>
              <span className="text-slate-600">
                {formatDisplayValue(p.value, p.unit)}
              </span>
              <StatusPill status={p.status} language={language} />
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-700">{t.noHighLowText}</p>
      )}

      {activeTrendNote && (
        <div className="mt-4 rounded-xl bg-white/90 border border-teal-200 px-4 py-2.5 text-xs text-slate-700">
          <span className="font-semibold text-teal-800">
            {t.historicalTrend}:{' '}
          </span>
          {activeTrendNote}
        </div>
      )}

      <div className="mt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          {t.doctorQuestionsTitle}
        </h4>
        <ul className="mt-2 space-y-2">
          {questions.map((q, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-sm leading-relaxed text-slate-800"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
