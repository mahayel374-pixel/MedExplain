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
  const ap = t.assistantPage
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
  const [copiedId, setCopiedId] = useState(null)
  const [editingIdx, setEditingIdx] = useState(null)
  const [editDraft, setEditDraft] = useState('')
  const copyTimerRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const endRef = useRef(null)

  useEffect(() => {
    setHistory([])
    setSelectedReportId('')
    setError('')
    setCopiedId(null)
    setEditingIdx(null)
    setEditDraft('')
    stopSpeech()
  }, [profileRevision, stopSpeech])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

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

  const handleCopyMessage = async (msgId, text) => {
    try {
      await navigator.clipboard.writeText(text || '')
      setCopiedId(msgId)
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => {
        setCopiedId((prev) => (prev === msgId ? null : prev))
      }, 2000)
    } catch {
      // Clipboard API unavailable or denied
    }
  }

  const handleStartEditMessage = (idx, content) => {
    setEditingIdx(idx)
    setEditDraft(content || '')
  }

  const handleCancelEditMessage = () => {
    setEditingIdx(null)
    setEditDraft('')
  }

  const submitQuestion = async (raw, baseHistory = null) => {
    const trimmed = (raw || '').trim()
    if (!trimmed || loading) return

    const prior = Array.isArray(baseHistory) ? baseHistory : history
    const next = [...prior, { role: 'user', content: trimmed }]
    stopSpeech()
    setEditingIdx(null)
    setEditDraft('')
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
            history: prior.map(({ role, content }) => ({ role, content })),
            report_context: buildContext(),
          }),
        },
        { timeoutMs: 45000, onRetry: (msg) => setRetryNote(msg) }
      )
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.detail || ap.reachError)

      setHistory([
        ...next,
        {
          role: 'assistant',
          content: data.answer || '',
          sources: data.sources || [],
          source_details: data.source_details || [],
        },
      ])
    } catch (err) {
      setError(err.message || ap.reachError)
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
      setError(t.voiceNotSupported)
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
          fd.append('language', language)
          const res = await fetchWithRetry(
            `${API_URL}/transcribe`,
            {
              method: 'POST',
              body: fd,
            },
            { timeoutMs: 45000 }
          )
          const data = await res.json().catch(() => null)
          if (!res.ok) throw new Error(data?.detail || ap.transcribeError)
          if (data?.text) {
            setQuestion((prev) => (prev ? `${prev} ${data.text}` : data.text))
          }
        } catch (err) {
          setError(err.message || ap.transcribeError)
        } finally {
          setIsTranscribing(false)
        }
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch {
      setError(t.micDenied)
    }
  }

  return (
    <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-5 h-[calc(100vh-40px)]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
            {ap.eyebrow}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            {ap.title}
          </h1>
          <p className="text-sm text-[#4A5A6E] mt-0.5">
            {ap.profileLabel}:{' '}
            <strong>{activeProfile?.name || t.selfLabel}</strong> &middot;{' '}
            {ap.languageLabel}: <strong>{langMeta.native}</strong>
          </p>
        </div>

        <select
          aria-label={ap.reportContextLabel}
          value={selectedReportId}
          onChange={(e) => setSelectedReportId(e.target.value)}
          className="rounded-xl border border-[#D9D2C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#14263D]"
        >
          <option value="">{ap.noReportOption}</option>
          {reports.map((r) => {
            const key = r._routeId || r.report_id
            return (
              <option key={key} value={key}>
                {r.report_date || t.trendsPage.noDate} — {r.report_type}
              </option>
            )
          })}
        </select>
      </div>

      <section className="flex-1 min-h-0 rounded-2xl bg-white border border-[#E6E1D7] shadow-xs flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FBF9F6]">
          {history.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-4">
              <p className="text-sm text-[#5C6776] max-w-md">{ap.emptyHint}</p>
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
            history.map((msg, idx) => {
              const isEditing = msg.role === 'user' && editingIdx === idx
              const copyKey = `assistant-copy-${idx}`
              const isCopied = copiedId === copyKey

              return (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? isEditing
                          ? 'w-full bg-white border border-[#2F5D8A] text-[#14263D] shadow-xs'
                          : 'bg-[#2F5D8A] text-white'
                        : 'bg-white border border-[#E6E1D7] text-[#14263D] shadow-xs'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <textarea
                          rows={3}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="w-full rounded-xl border border-[#D9D2C5] bg-[#FBF9F6] px-3 py-2 text-sm text-[#14263D] focus:border-[#2F5D8A] focus:bg-white focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={handleCancelEditMessage}
                            className="rounded-lg border border-[#E6E1D7] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A5A6E] hover:bg-[#F8F6F2] cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={!editDraft.trim() || loading}
                            onClick={() =>
                              submitQuestion(editDraft, history.slice(0, idx))
                            }
                            className="rounded-lg bg-[#2F5D8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
                          >
                            {t.saveAndSend}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                    {msg.role === 'assistant' && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {speechSupported && (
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
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(copyKey, msg.content)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D7] bg-[#F8F6F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#4A5A6E] hover:bg-[#EBF2F8] hover:text-[#2F5D8A] transition-colors cursor-pointer"
                        >
                          <span aria-hidden="true">{isCopied ? '✓' : '📋'}</span>
                          {isCopied ? t.copied : t.copy}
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

                  {msg.role === 'user' && !isEditing && (
                    <div className="mt-1 flex items-center gap-2 pr-1">
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(copyKey, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6776] hover:text-[#2F5D8A] transition-colors cursor-pointer"
                      >
                        <span aria-hidden="true">{isCopied ? '✓' : '📋'}</span>
                        {isCopied ? t.copied : t.copy}
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleStartEditMessage(idx, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6776] hover:text-[#2F5D8A] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <span aria-hidden="true">✏️</span>
                        {t.edit}
                      </button>
                    </div>
                  )}
                </div>
              )
            })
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
            title={isRecording ? t.stopRecording : t.voiceHint}
            aria-label={isRecording ? t.stopRecording : t.startRecording}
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
