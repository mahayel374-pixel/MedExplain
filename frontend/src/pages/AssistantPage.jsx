import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchWithRetry } from '../utils/fetchWithRetry.js'
import { API_URL } from '../utils/formatters.js'
import { getLanguageMeta, getText } from '../utils/i18n.js'
import { useSpeechSynthesis } from '../utils/speech.js'

function badgeTone(publisher = '') {
  const pub = publisher.toLowerCase()
  if (pub.includes('medlineplus'))
    return 'bg-[#ECF6F4] text-[#2A8C82] border-[#CFE7E3]'
  if (pub.includes('nih'))
    return 'bg-[#EBF2F8] text-[#2F5D8A] border-[#CFE0EE]'
  if (pub.includes('who'))
    return 'bg-indigo-50 text-indigo-800 border-indigo-200'
  return 'bg-[#F3EFE8] text-[#4A5A6E] border-[#E6E1D7]'
}

export default function AssistantPage() {
  const {
    token,
    user,
    activeProfile,
    profileRevision,
    savedReports,
    sessionReports,
    language,
  } = useAuth()
  const t = getText(language)
  const langMeta = getLanguageMeta(language)
  const {
    speakingId,
    isSupported: speechSupported,
    toggleSpeak,
    stopSpeech,
  } = useSpeechSynthesis(language)

  const reports = useMemo(
    () => (user ? savedReports : Object.values(sessionReports || {})),
    [user, savedReports, sessionReports]
  )

  const [selectedReportId, setSelectedReportId] = useState('')
  const [question, setQuestion] = useState('')
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [retryNote, setRetryNote] = useState('')
  const [error, setError] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const endRef = useRef(null)

  useEffect(() => {
    setHistory([])
    setSelectedReportId('')
    setError('')
    stopSpeech()
  }, [profileRevision, stopSpeech])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, loading])

  const selectedReport = reports.find(
    (r) => (r._routeId || r.report_id) === selectedReportId
  )

  const buildContext = () => {
    if (!selectedReport) return undefined
    const lines = [
      `Report Type: ${selectedReport.report_type || 'General Lab Report'}`,
      ...(selectedReport.parameters || []).slice(0, 25).map(
        (p) =>
          `- ${p.test_name}: ${p.value} ${p.unit || ''} (Range: ${p.ref_range || 'N/A'}, Status: ${p.status})`
      ),
    ]
    return lines.join('\n')
  }

  const submitQuestion = async (raw) => {
    const trimmed = (raw || '').trim()
    if (!trimmed || loading) return

    const next = [...history, { role: 'user', content: trimmed }]
    setHistory(next)
    setQuestion('')
    setLoading(true)
    setRetryNote('')
    setError('')

    try {
      const headers = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`
      const res = await fetchWithRetry(
        `${API_URL}/chat`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            report_id: selectedReport?.report_id || null,
            question: trimmed,
            language,
            history: history.map(({ role, content }) => ({ role, content })),
            report_context: buildContext(),
          }),
        },
        { timeoutMs: 45000, onRetry: (msg) => setRetryNote(msg) }
      )
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.detail || `Chat failed (${res.status}).`)

      setHistory([
        ...next,
        {
          role: 'assistant',
          content: data.answer || 'No response returned.',
          sources: data.sources || [],
          source_details: data.source_details || [],
        },
      ])
    } catch (err) {
      setError(err.message || 'Could not reach assistant.')
    } finally {
      setLoading(false)
      setRetryNote('')
    }
  }

  const toggleRecording = async () => {
    setError('')
    if (isRecording) {
      mediaRecorderRef.current?.stop()
      setIsRecording(false)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop())
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        if (!blob.size) return
        setIsTranscribing(true)
        try {
          const fd = new FormData()
          fd.append('file', blob, 'question.webm')
          const res = await fetchWithRetry(
            `${API_URL}/transcribe`,
            {
              method: 'POST',
              body: fd,
            },
            { timeoutMs: 45000 }
          )
          const data = await res.json().catch(() => null)
          if (!res.ok) throw new Error(data?.detail || 'Transcription failed.')
          if (data?.text) {
            setQuestion((prev) => (prev ? `${prev} ${data.text}` : data.text))
          }
        } catch (err) {
          setError(err.message || 'Failed to transcribe voice.')
        } finally {
          setIsTranscribing(false)
        }
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch {
      setError('Microphone permission denied or unavailable.')
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-5 h-[calc(100vh-40px)]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            Grounded in MedlinePlus, NIH &amp; WHO
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            AI Health Assistant
          </h1>
          <p className="text-sm text-[#4A5A6E] mt-0.5">
            Profile: <strong>{user ? activeProfile?.name || 'Self' : 'Guest'}</strong>{' '}
            &middot; Language: <strong>{langMeta.native}</strong>
          </p>
        </div>

        <select
          aria-label="Report context"
          value={selectedReportId}
          onChange={(e) => setSelectedReportId(e.target.value)}
          className="rounded-xl border border-[#D9D2C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#14263D]"
        >
          <option value="">General Medical Knowledge (No Report)</option>
          {reports.map((r) => {
            const key = r._routeId || r.report_id
            return (
              <option key={key} value={key}>
                {r.report_date || 'No date'} — {r.report_type}
              </option>
            )
          })}
        </select>
      </div>

      <section className="flex-1 min-h-0 rounded-2xl bg-white border border-[#E6E1D7] shadow-xs flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FBF9F6]">
          {history.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-4">
              <p className="text-sm text-[#5C6776] max-w-md">
                Ask about any lab parameter, prescription shorthand, or selected
                report. Casual phrasing and spelling typos are handled gently.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {t.starterPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => submitQuestion(p)}
                    className="rounded-full border border-[#CFE0EE] bg-white px-3.5 py-1.5 text-xs font-medium text-[#2F5D8A] hover:bg-[#EBF2F8] cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            history.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#2F5D8A] text-white'
                      : 'bg-white border border-[#E6E1D7] text-[#14263D] shadow-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.role === 'assistant' && speechSupported && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSpeak(`assistant-msg-${idx}`, msg.content, language)}
                        aria-label={
                          speakingId === `assistant-msg-${idx}`
                            ? t.stopReading
                            : t.readMessageAloud
                        }
                        aria-pressed={speakingId === `assistant-msg-${idx}`}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          speakingId === `assistant-msg-${idx}`
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-[#E6E1D7] bg-[#F8F6F2] text-[#2F5D8A] hover:bg-[#EBF2F8]'
                        }`}
                      >
                        <span aria-hidden="true">
                          {speakingId === `assistant-msg-${idx}` ? '⏹' : '🔊'}
                        </span>
                        {speakingId === `assistant-msg-${idx}`
                          ? t.stopReading
                          : t.readMessageAloud}
                      </button>
                    </div>
                  )}
                  {msg.role === 'assistant' &&
                    Array.isArray(msg.source_details) &&
                    msg.source_details.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-[#EFEBE3] flex flex-wrap gap-1.5">
                        {msg.source_details.map((src, sIdx) =>
                          src.url ? (
                            <a
                              key={sIdx}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeTone(src.publisher)}`}
                            >
                              {src.label} ↗
                            </a>
                          ) : (
                            <span
                              key={sIdx}
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeTone(src.publisher)}`}
                            >
                              {src.label}
                            </span>
                          )
                        )}
                      </div>
                    )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white border border-[#E6E1D7] px-4 py-2.5 text-sm text-[#5C6776]">
                {retryNote || t.thinking}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-5 mt-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            submitQuestion(question)
          }}
          className="p-4 border-t border-[#EFEBE3] bg-white flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={toggleRecording}
            disabled={isTranscribing || loading}
            aria-label={isRecording ? 'Stop recording' : 'Start voice recording'}
            className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-60 ${
              isRecording
                ? 'border-rose-300 bg-rose-50 text-rose-700 animate-pulse'
                : 'border-[#D9D2C5] bg-[#F8F6F2] text-[#14263D] hover:bg-[#EFEBE3]'
            }`}
          >
            {isRecording ? '⏹' : '🎤'}
          </button>

          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              isTranscribing ? t.transcribing : t.chatbotPlaceholder
            }
            disabled={isTranscribing}
            className="flex-1 rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-4 py-2.5 text-sm text-[#14263D] focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
          />

          <button
            type="submit"
            disabled={!question.trim() || loading || isTranscribing}
            className="rounded-xl bg-[#2F5D8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
          >
            {t.send}
          </button>
        </form>
      </section>
    </main>
  )
}
