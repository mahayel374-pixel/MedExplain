import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DoctorPrepCard from '../components/DoctorPrepCard.jsx'
import GlossaryModal from '../components/GlossaryModal.jsx'
import StatusPill from '../components/StatusPill.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { API_URL, formatDisplayValue } from '../utils/formatters.js'

export default function ReportDetailPage() {
  const { id } = useParams()
  const {
    token,
    language,
    trendNote,
    profileRevision,
    getReportById,
    historyLoading,
  } = useAuth()

  const report = getReportById(id)

  const [selectedParam, setSelectedParam] = useState(null)

  // TTS state
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakError, setSpeakError] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const audioRef = useRef(null)

  // PDF Export state
  const [exportingPdf, setExportingPdf] = useState(false)
  const [exportError, setExportError] = useState('')

  // Chatbot & voice state
  const [question, setQuestion] = useState('')
  const [chatHistory, setChatHistory] = useState([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const chatEndRef = useRef(null)

  // Reset report-scoped transient UI whenever route id or active profile changes
  useEffect(() => {
    setSelectedParam(null)
    setChatHistory([])
    setChatError('')
    setSpeakError('')
    setExportError('')
    setQuestion('')
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return ''
    })
  }, [id, profileRevision])

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, chatLoading])

  if (!report) {
    return (
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-10">
          <h1 className="text-xl font-bold text-slate-900">
            {historyLoading ? 'Loading report...' : 'Report not found'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {historyLoading
              ? 'Fetching saved report details.'
              : 'This report may have been cleared, deleted, or belongs to a different family profile.'}
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    )
  }

  const parameters = report.parameters || []
  const summary = report.summary || []
  const prescriptionCodes = report.prescription_codes || []

  const handleExportPdf = async () => {
    setExportingPdf(true)
    setExportError('')
    try {
      const response = await fetch(`${API_URL}/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report,
          trend_note: trendNote || undefined,
        }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(
          payload?.detail || `PDF export failed (${response.status}).`
        )
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'MedExplain_Summary.pdf'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setExportError(err.message || 'Could not export PDF summary.')
    } finally {
      setExportingPdf(false)
    }
  }

  const handleReadAloud = async () => {
    const summaryText = summary.join(' ').trim()
    if (!summaryText) return

    setIsSpeaking(true)
    setSpeakError('')
    try {
      const response = await fetch(`${API_URL}/speak`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: summaryText, language }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(
          payload?.detail || `Speech failed (${response.status}).`
        )
      }
      const blob = await response.blob()
      if (audioUrl) URL.revokeObjectURL(audioUrl)
      const nextUrl = URL.createObjectURL(blob)
      setAudioUrl(nextUrl)
      setTimeout(() => {
        audioRef.current?.play().catch(() => {})
      }, 50)
    } catch (err) {
      setSpeakError(err.message || 'Could not generate audio summary.')
    } finally {
      setIsSpeaking(false)
    }
  }

  const handleSendQuestion = async (event) => {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || chatLoading) return

    const userMessage = { role: 'user', content: trimmed }
    const nextHistory = [...chatHistory, userMessage]
    setChatHistory(nextHistory)
    setQuestion('')
    setChatLoading(true)
    setChatError('')

    try {
      const headers = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`

      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          report_id: report.report_id || null,
          question: trimmed,
          language,
          history: chatHistory.map(({ role, content }) => ({ role, content })),
        }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.detail || `Chat failed (${response.status}).`)
      }

      setChatHistory([
        ...nextHistory,
        {
          role: 'assistant',
          content: payload.answer || 'No response returned.',
          sources: payload.sources || [],
          language: payload.language || language,
        },
      ])
    } catch (err) {
      setChatError(err.message || 'Could not reach the chatbot service.')
    } finally {
      setChatLoading(false)
    }
  }

  const handleToggleRecording = async () => {
    setChatError('')
    if (isRecording) {
      mediaRecorderRef.current?.stop()
      setIsRecording(false)
      return
    }

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setChatError('Voice recording is not supported in this browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        if (!blob.size) return

        setIsTranscribing(true)
        try {
          const formData = new FormData()
          formData.append('file', blob, 'question.webm')
          const response = await fetch(`${API_URL}/transcribe`, {
            method: 'POST',
            body: formData,
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok) {
            throw new Error(
              payload?.detail || `Transcription failed (${response.status}).`
            )
          }
          if (payload?.text) {
            setQuestion((prev) =>
              prev ? `${prev} ${payload.text}` : payload.text
            )
          }
        } catch (err) {
          setChatError(err.message || 'Failed to transcribe audio.')
        } finally {
          setIsTranscribing(false)
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch {
      setChatError('Microphone permission was denied or unavailable.')
    }
  }

  return (
    <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 space-y-6">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900"
      >
        &larr; Back to Dashboard
      </Link>

      {/* Report Overview Header */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Report Detail
            </span>
            {report.pii_redacted && (
              <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                PII Redacted
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
            {report.report_type || 'General Lab Report'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Report Date: {report.report_date || 'Not specified'}
            {report.saved ? ' · Saved to history' : ' · Temporary session view'}
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {exportingPdf ? 'Generating PDF...' : 'Download Summary PDF'}
          </button>
          {exportError && (
            <p className="text-xs text-rose-700">{exportError}</p>
          )}
        </div>
      </section>

      {/* Extraction Note (Images / Scanned PDFs) */}
      {report.extraction_note && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 text-sm text-amber-900">
          <p className="font-semibold">Note on File Extraction</p>
          <p className="mt-1">{report.extraction_note}</p>
        </div>
      )}

      {/* Pre-Visit Doctor Prep Card Preview */}
      <DoctorPrepCard parameters={parameters} trendNote={trendNote} />

      {/* Simple Summary + Read Aloud */}
      {summary.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              Simple Summary
            </h2>
            <button
              type="button"
              onClick={handleReadAloud}
              disabled={isSpeaking}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span aria-hidden="true">🔊</span>
              {isSpeaking
                ? 'Generating audio...'
                : language === 'te'
                  ? 'Read Aloud (తెలుగు)'
                  : 'Read Aloud'}
            </button>
          </div>

          <ul className="mt-3 space-y-2.5">
            {summary.map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700"
              >
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          {speakError && (
            <p className="mt-3 text-xs text-rose-700">{speakError}</p>
          )}
          {audioUrl && (
            <audio
              ref={audioRef}
              controls
              src={audioUrl}
              className="mt-4 w-full h-10"
            />
          )}
        </section>
      )}

      {/* Parameters Table */}
      {parameters.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="text-base font-bold text-slate-900">
              Test Parameters
            </h2>
            <p className="text-xs text-slate-500">
              Click any test name to open a plain-language glossary card
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3">Test Parameter</th>
                  <th className="px-6 py-3">Value</th>
                  <th className="px-6 py-3">Lab Range</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {parameters.map((param, idx) => (
                  <tr
                    key={`${param.test_name}-${idx}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-6 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => setSelectedParam(param)}
                        className="text-left text-teal-700 hover:text-teal-900 hover:underline decoration-teal-400 underline-offset-2 focus:outline-none focus:ring-2 focus:ring-teal-500 rounded cursor-pointer"
                      >
                        {param.test_name}
                      </button>
                    </td>
                    <td className="px-6 py-3.5 text-slate-800 whitespace-nowrap font-medium">
                      {formatDisplayValue(param.value, param.unit)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 whitespace-nowrap">
                      {param.ref_range || 'Not stated'}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <StatusPill status={param.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Prescription Shorthand Decoder */}
      {prescriptionCodes.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
          <h2 className="text-base font-bold text-slate-900">
            Prescription Shorthand Decoder
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Educational reference only — never change dosing without consulting
            your doctor or pharmacist.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {prescriptionCodes.map((item) => (
              <div
                key={item.code}
                className="rounded-xl bg-slate-50 border border-slate-200 p-3.5"
              >
                <span className="inline-block rounded-md bg-teal-600 px-2 py-0.5 text-xs font-bold text-white">
                  {item.code}
                </span>
                <p className="mt-2 text-sm font-medium text-slate-800">
                  {item.meaning_en}
                </p>
                <p className="mt-0.5 text-sm text-teal-800">
                  {item.meaning_te}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive RAG Chatbot */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Ask MedExplain Chatbot
            </h2>
            <p className="text-xs text-slate-500">
              Answers grounded in trusted medical definitions and your redacted
              report ({language === 'te' ? 'తెలుగు' : 'English'})
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {report.rag_indexed
              ? 'Report indexed with FAISS'
              : 'Medical glossary active'}
          </span>
        </div>

        <div className="p-6 space-y-4">
          <div className="max-h-80 overflow-y-auto space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
            {chatHistory.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                {language === 'te'
                  ? 'మీ రిపోర్ట్ గురించి ఏదైనా ప్రశ్న అడగండి (ఉదా: "హీమోగ్లోబిన్ అంటే ఏమిటి?")'
                  : 'Ask a follow-up question about your report (e.g., "What does Hemoglobin measure?").'}
              </p>
            ) : (
              chatHistory.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-teal-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.role === 'assistant' &&
                      Array.isArray(msg.sources) &&
                      msg.sources.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                          {msg.sources.map((src, sIdx) => (
                            <span
                              key={sIdx}
                              className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              ))
            )}

            {chatLoading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-2.5 text-sm text-slate-500">
                  {language === 'te'
                    ? 'సమాధానం సిద్ధం అవుతోంది...'
                    : 'Thinking...'}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {chatError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
              {chatError}
            </div>
          )}

          <form onSubmit={handleSendQuestion} className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleRecording}
              disabled={isTranscribing || chatLoading}
              title={
                isRecording
                  ? 'Stop recording'
                  : 'Ask with voice (English / Telugu / Hindi)'
              }
              aria-label={isRecording ? 'Stop recording' : 'Start voice recording'}
              className={`shrink-0 inline-flex h-10 w-10 items-center justify-center rounded-xl border text-base transition-colors cursor-pointer disabled:opacity-60 ${
                isRecording
                  ? 'border-rose-300 bg-rose-50 text-rose-700 animate-pulse'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isRecording ? '⏹' : '🎤'}
            </button>

            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                isTranscribing
                  ? 'Transcribing voice...'
                  : language === 'te'
                    ? 'మీ ప్రశ్నను ఇక్కడ టైప్ చేయండి...'
                    : 'Type your question about this report...'
              }
              disabled={isTranscribing}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-50"
            />

            <button
              type="submit"
              disabled={!question.trim() || chatLoading || isTranscribing}
              className="shrink-0 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Send
            </button>
          </form>
        </div>
      </section>

      <GlossaryModal
        parameter={selectedParam}
        onClose={() => setSelectedParam(null)}
      />
    </main>
  )
}
