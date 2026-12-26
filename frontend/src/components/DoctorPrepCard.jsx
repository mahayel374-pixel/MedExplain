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
    language !== 'en' && Array.isArray(translatedQuestions) && translatedQuestions.length > 0
      ? translatedQuestions
      : buildDoctorQuestions(parameters)
  const activeTrendNote =
    language !== 'en' && translatedTrendNote ? translatedTrendNote : trendNote

  return (
    <section className="rounded-2xl bg-[#FBF9F6] border border-[#E6E1D7] border-l-4 border-l-[#2A8C82] shadow-xs p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            {t.appointmentReady}
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-[#14263D]">
            {t.doctorPrepTitle}
          </h3>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-white border border-[#CFE7E3] px-3 py-1 text-xs font-semibold text-[#2A8C82]">
          {flagged.length > 0 ? t.outOfRange(flagged.length) : t.noFlags}
        </span>
      </div>

      {flagged.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {flagged.slice(0, 6).map((p, idx) => (
            <div
              key={`${p.test_name}-${idx}`}
              className="inline-flex items-center gap-2 rounded-xl bg-white border border-[#E6E1D7] px-3 py-1.5 text-xs"
            >
              <span className="font-semibold text-[#14263D]">
                {language !== 'en' && parameterDisplayMap[p.test_name]?.display_name
                  ? parameterDisplayMap[p.test_name].display_name
                  : p.test_name}
              </span>
              <span className="text-[#4A5A6E]">
                {formatDisplayValue(p.value, p.unit)}
              </span>
              <StatusPill status={p.status} language={language} />
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-[#4A5A6E]">{t.noHighLowText}</p>
      )}

      {activeTrendNote && (
        <div className="mt-4 rounded-xl bg-white border border-[#E6E1D7] px-4 py-2.5 text-xs text-[#4A5A6E]">
          <span className="font-semibold text-[#2F5D8A]">
            {t.historicalTrend}:{' '}
          </span>
          {activeTrendNote}
        </div>
      )}

      <div className="mt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C6776]">
          {t.doctorQuestionsTitle}
        </h4>
        <ul className="mt-2 space-y-2">
          {questions.map((q, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-sm leading-relaxed text-[#14263D]"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2A8C82]" />
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
