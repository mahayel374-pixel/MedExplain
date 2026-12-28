import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DoctorPrepCard, {
  buildDoctorQuestions,
} from '../components/DoctorPrepCard.jsx'
import GlossaryModal from '../components/GlossaryModal.jsx'
import RangeBar from '../components/RangeBar.jsx'
import StatusPill from '../components/StatusPill.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchWithRetry } from '../utils/fetchWithRetry.js'
import { API_URL, formatDisplayValue } from '../utils/formatters.js'
import { getLanguageMeta, getText } from '../utils/i18n.js'
import { useSpeechSynthesis } from '../utils/speech.js'

function getTranslationCacheKey(report, trendNote, lang) {
  if (!report || !lang || lang === 'en') return ''
  const raw = JSON.stringify({
    rt: report.report_type || '',
    s: report.summary || [],
    en: report.extraction_note || '',
    tn: trendNote || '',
    p: (report.parameters || []).map((p) => [
      p.test_name,
      p.value,
      p.unit,
      p.ref_range,
      p.status,
      p.simple_explanation,
      p.glossary_tip,
    ]),
  })
  let hash = 0
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0
  }
  return `medexplain_${lang}_v1_${report.report_id || 'tmp'}_${Math.abs(hash)}`
}

function readCachedTranslation(key) {
  if (!key) return null
  try {
    const item = localStorage.getItem(key)
    return item ? JSON.parse(item) : null
  } catch {
    return null
  }
}

function writeCachedTranslation(key, data) {
  if (!key || !data) return
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Ignore quota errors
  }
}

function publisherBadgeClass(publisher = '') {
  const pub = publisher.toLowerCase()
  if (pub.includes('medlineplus'))
    return 'bg-[#ECF6F4] text-[#2A8C82] border-[#CFE7E3] hover:bg-[#DEF0EC]'
  if (pub.includes('nih'))
    return 'bg-[#EBF2F8] text-[#2F5D8A] border-[#CFE0EE] hover:bg-[#DCEAF5]'
  if (pub.includes('who'))
    return 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
  return 'bg-[#F3EFE8] text-[#4A5A6E] border-[#E6E1D7] hover:bg-[#EAE4D9]'
}

export default function ReportDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const {
    token,
    language,
    trendNote,
    profileRevision,
    getReportById,
    updateReportInState,
    deleteReport,
    refreshReports,
    historyLoading,
  } = useAuth()

  const report = getReportById(id)
  const t = getText(language)
  const langMeta = getLanguageMeta(language)

  const [selectedParam, setSelectedParam] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deletingReport, setDeletingReport] = useState(false)

  // Per-language translation cache for the current report (React state + localStorage)
  const [translatedByLang, setTranslatedByLang] = useState({})
  const [translating, setTranslating] = useState(false)
  const [translateStatus, setTranslateStatus] = useState('')
  const [translateError, setTranslateError] = useState('')
  const [translateRetryTick, setTranslateRetryTick] = useState(0)

  const activeTranslation =
    language !== 'en' ? translatedByLang[language] || null : null

  // Manual parameter editing / verification state
  const [isEditingParams, setIsEditingParams] = useState(false)
  const [draftParams, setDraftParams] = useState([])
  const [savingParams, setSavingParams] = useState(false)
  const [editError, setEditError] = useState('')

  // TTS state (summary mp3 + per-message browser speechSynthesis)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakError, setSpeakError] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const audioRef = useRef(null)
  const {
    speakingId,
    isSupported: speechSupported,
    toggleSpeak,
    stopSpeech,
  } = useSpeechSynthesis(language)

  // PDF Export state
  const [exportingPdf, setExportingPdf] = useState(false)
  const [exportError, setExportError] = useState('')

  // Chatbot & voice state
  const [question, setQuestion] = useState('')
  const [chatHistory, setChatHistory] = useState([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatRetryNote, setChatRetryNote] = useState('')
  const [chatTranslating, setChatTranslating] = useState(false)
  const [chatError, setChatError] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [editingIdx, setEditingIdx] = useState(null)
  const [editDraft, setEditDraft] = useState('')
  const copyTimerRef = useRef(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const chatEndRef = useRef(null)

  const parameterDisplayMap = useMemo(() => {
    const map = {}
    for (const item of activeTranslation?.parameters || []) {
      if (item?.test_name) map[item.test_name] = item
    }
    return map
  }, [activeTranslation])

  const translationCacheKey = useMemo(
    () => getTranslationCacheKey(report, trendNote, language),
    [report, trendNote, language]
  )

  // Reset report-scoped transient UI whenever route id or active profile changes
  useEffect(() => {
    setSelectedParam(null)
    setTranslatedByLang({})
    setTranslateError('')
    setTranslateStatus('')
    setIsEditingParams(false)
    setDraftParams([])
    setEditError('')
    setChatHistory([])
    setChatError('')
    setChatRetryNote('')
    setCopiedId(null)
    setEditingIdx(null)
    setEditDraft('')
    setSpeakError('')
    setExportError('')
    setQuestion('')
    stopSpeech()
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return ''
    })
  }, [id, profileRevision, stopSpeech])

  // Clear old TTS audio when switching languages so audio always matches visible language
  useEffect(() => {
    setSpeakError('')
    setTranslateError('')
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return ''
    })
  }, [language])

  // Auto-translate ALL visible report content into the selected non-English language (single batch + localStorage cache)
  useEffect(() => {
    if (language === 'en' || !report || translating) return
    if (activeTranslation) return

    const cached = readCachedTranslation(translationCacheKey)
    if (cached && Array.isArray(cached.summary) && cached.summary.length > 0) {
      setTranslatedByLang((prev) => ({ ...prev, [language]: cached }))
      setTranslateError('')
      return
    }

    let cancelled = false

    const fetchTranslation = async () => {
      setTranslating(true)
      setTranslateStatus(
        language === 'te' ? t.translating : `Translating to ${langMeta.native}...`
      )
      setTranslateError('')
      try {
        const defaultQuestions = buildDoctorQuestions(report.parameters || [])
        const response = await fetchWithRetry(
          `${API_URL}/translate`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              target_language: language,
              report_type: report.report_type || 'General Lab Report',
              summary: report.summary || [],
              parameters: report.parameters || [],
              doctor_questions: defaultQuestions,
              trend_note: trendNote || null,
              extraction_note: report.extraction_note || null,
            }),
          },
          { timeoutMs: 45000, onRetry: (msg) => setTranslateStatus(msg) }
        )
        const payload = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(
            payload?.detail || `Translation failed (${response.status}).`
          )
        }
        if (!cancelled) {
          setTranslatedByLang((prev) => ({ ...prev, [language]: payload }))
          writeCachedTranslation(translationCacheKey, payload)
        }
      } catch (err) {
        if (!cancelled) {
          setTranslateError(
            err.message ||
              `Could not translate this report into ${langMeta.native} right now.`
          )
        }
      } finally {
        if (!cancelled) {
          setTranslating(false)
          setTranslateStatus('')
        }
      }
    }

    fetchTranslation()
    return () => {
      cancelled = true
    }
  }, [
    language,
    langMeta.native,
    report,
    activeTranslation,
    translating,
    trendNote,
    translationCacheKey,
    translateRetryTick,
    t.translating,
  ])

  // Seamlessly translate existing assistant chat replies whenever language is toggled
  useEffect(() => {
    const missing = chatHistory
      .map((msg, idx) => ({ msg, idx }))
      .filter(
        ({ msg }) => msg.role === 'assistant' && !msg.contentByLang?.[language]
      )

    if (!missing.length || chatTranslating) return
    let cancelled = false

    const translateExistingReplies = async () => {
      setChatTranslating(true)
      try {
        const sourceTexts = missing.map(({ msg }) => msg.content)
        const response = await fetchWithRetry(
          `${API_URL}/translate-messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messages: sourceTexts,
              target_language: language,
            }),
          },
          { timeoutMs: 40000, retries: 1 }
        )
        const payload = await response.json().catch(() => null)
        if (!response.ok || !Array.isArray(payload?.messages)) return
        if (cancelled) return

        setChatHistory((prev) =>
          prev.map((msg, idx) => {
            const matchIdx = missing.findIndex((m) => m.idx === idx)
            if (matchIdx === -1) return msg
            const translatedText = payload.messages[matchIdx] || msg.content
            return {
              ...msg,
              contentByLang: {
                ...(msg.contentByLang || {}),
                [language]: translatedText,
              },
            }
          })
        )
      } catch {
        // Non-blocking: original reply remains visible if translation endpoint unavailable
      } finally {
        if (!cancelled) setChatTranslating(false)
      }
    }

    translateExistingReplies()
    return () => {
      cancelled = true
    }
  }, [language, chatHistory, chatTranslating])

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, chatLoading])

  if (!report) {
    return (
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-16 text-center">
        <div className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-10">
          <h1 className="text-xl font-bold text-[#14263D]">
            {historyLoading ? t.reportNotFoundLoading : t.reportNotFoundTitle}
          </h1>
          <p className="mt-2 text-sm text-[#5C6776]">
            {historyLoading
              ? t.reportNotFoundLoadingDesc
              : t.reportNotFoundDesc}
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center rounded-xl bg-[#2F5D8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#244B70]"
          >
            {t.backToDashboard}
          </Link>
        </div>
      </main>
    )
  }

  const parameters = report.parameters || []
  const rawSummary = report.summary || []
  const displaySummary =
    language !== 'en' &&
    Array.isArray(activeTranslation?.summary) &&
    activeTranslation.summary.length > 0
      ? activeTranslation.summary
      : rawSummary
  const displayReportType =
    language !== 'en' && activeTranslation?.report_type
      ? activeTranslation.report_type
      : report.report_type || 'General Lab Report'
  const displayExtractionNote =
    language !== 'en' && activeTranslation?.extraction_note
      ? activeTranslation.extraction_note
      : report.extraction_note
  const prescriptionCodes = report.prescription_codes || []

  const buildReportContextSnippet = () => {
    const lines = [`Report Type: ${report.report_type || 'General Lab Report'}`]
    if (report.report_date) lines.push(`Date: ${report.report_date}`)
    if (parameters.length > 0) {
      lines.push('Parameters:')
      for (const p of parameters.slice(0, 25)) {
        lines.push(
          `- ${p.test_name}: ${p.value} ${p.unit || ''} (Range: ${p.ref_range || 'N/A'}, Status: ${p.status})`
        )
      }
    } else {
      lines.push(
        'No numeric lab values were extracted from this uploaded file yet.'
      )
    }
    return lines.join('\n')
  }

  const handleStartEditing = () => {
    setEditError('')
    setDraftParams(
      parameters.length > 0
        ? parameters.map((p) => ({ ...p }))
        : [
            {
              test_name: '',
              value: '',
              unit: '',
              ref_range: '',
              status: 'Needs Verification',
              simple_explanation: '',
              glossary_tip: '',
            },
          ]
    )
    setIsEditingParams(true)
  }

  const handleDraftChange = (index, field, value) => {
    setDraftParams((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    )
  }

  const handleAddDraftRow = () => {
    setDraftParams((prev) => [
      ...prev,
      {
        test_name: '',
        value: '',
        unit: '',
        ref_range: '',
        status: 'Needs Verification',
        simple_explanation: '',
        glossary_tip: '',
      },
    ])
  }

  const handleRemoveDraftRow = (index) => {
    setDraftParams((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSaveParameters = async () => {
    const nonEmpty = draftParams.filter((row) => (row.test_name || '').trim())
    setSavingParams(true)
    setEditError('')

    try {
      const canPatchSaved = Boolean(token && report.saved && report.report_id)
      const url = canPatchSaved
        ? `${API_URL}/reports/${report.report_id}`
        : `${API_URL}/verify-parameters`
      const method = canPatchSaved ? 'PATCH' : 'POST'
      const headers = { 'Content-Type': 'application/json' }
      if (canPatchSaved) headers.Authorization = `Bearer ${token}`

      const response = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({
          parameters: nonEmpty,
          report_type: report.report_type,
          report_date: report.report_date,
        }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(
          payload?.detail || `Verification failed (${response.status}).`
        )
      }

      const updatedReport = canPatchSaved
        ? payload
        : {
            ...report,
            parameters: payload.parameters || [],
            manually_verified: true,
          }
      updateReportInState(id, updatedReport)
      setTranslatedByLang({})
      setIsEditingParams(false)
    } catch (err) {
      setEditError(err.message || 'Could not verify parameters.')
    } finally {
      setSavingParams(false)
    }
  }

  const handleExportPdf = async () => {
    setExportingPdf(true)
    setExportError('')
    try {
      const response = await fetchWithRetry(
        `${API_URL}/export-pdf`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report,
            trend_note: trendNote || undefined,
          }),
        },
        { timeoutMs: 45000 }
      )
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

  const handleDeleteCurrentReport = async () => {
    if (!report?.report_id) return
    setDeletingReport(true)
    setExportError('')
    try {
      const ok = await deleteReport(report.report_id)
      if (!ok) {
        setExportError(t.reportsPage.deleteFailed)
        return
      }
      await refreshReports()
      stopSpeech()
      navigate('/reports', { replace: true })
    } finally {
      setDeletingReport(false)
      setConfirmDelete(false)
    }
  }

  const handleReadAloud = async () => {
    if (language !== 'en' && (!activeTranslation?.summary?.length || translating)) {
      setSpeakError(translateError || t.translateWaitHint)
      return
    }
    const summaryText = displaySummary.join(' ').trim()
    if (!summaryText) return

    setIsSpeaking(true)
    setSpeakError('')
    try {
      const response = await fetchWithRetry(
        `${API_URL}/speak`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: summaryText, language }),
        },
        { timeoutMs: 45000 }
      )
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

  const submitQuestion = async (rawText, baseHistory = null) => {
    const trimmed = (rawText || '').trim()
    if (!trimmed || chatLoading) return

    const priorHistory = Array.isArray(baseHistory) ? baseHistory : chatHistory
    const userMessage = { role: 'user', content: trimmed }
    const nextHistory = [...priorHistory, userMessage]
    stopSpeech()
    setEditingIdx(null)
    setEditDraft('')
    setChatHistory(nextHistory)
    setQuestion('')
    setChatLoading(true)
    setChatRetryNote('')
    setChatError('')

    try {
      const headers = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`

      const response = await fetchWithRetry(
        `${API_URL}/chat`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            report_id: report.report_id || null,
            question: trimmed,
            language,
            history: priorHistory.map(({ role, content }) => ({ role, content })),
            report_context: buildReportContextSnippet(),
          }),
        },
        { timeoutMs: 45000, onRetry: (msg) => setChatRetryNote(msg) }
      )
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.detail || `Chat failed (${response.status}).`)
      }

      const replyLang = payload.language || language
      const replyText = payload.answer || 'No response returned.'
      setChatHistory([
        ...nextHistory,
        {
          role: 'assistant',
          content: replyText,
          contentByLang: { [replyLang]: replyText },
          sources: payload.sources || [],
          source_details: payload.source_details || [],
          language: replyLang,
        },
      ])
    } catch (err) {
      setChatError(err.message || 'Could not reach the chatbot service.')
    } finally {
      setChatLoading(false)
      setChatRetryNote('')
    }
  }

  const handleSendQuestion = (event) => {
    event.preventDefault()
    submitQuestion(question)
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
          formData.append('language', language)
          const response = await fetchWithRetry(
            `${API_URL}/transcribe`,
            {
              method: 'POST',
              body: formData,
            },
            { timeoutMs: 45000 }
          )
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
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F5D8A] hover:text-[#14263D]"
        >
          &larr; {t.backToDashboard}
        </Link>

        {language !== 'en' && translating && (
          <span className="inline-flex items-center gap-2 rounded-full bg-[#EBF2F8] border border-[#CFE0EE] px-3 py-1 text-xs font-semibold text-[#2F5D8A]">
            <span className="h-3 w-3 rounded-full border-2 border-[#CFE0EE] border-t-[#2F5D8A] animate-spin" />
            {translateStatus || t.translating}
          </span>
        )}
      </div>

      {language !== 'en' && translateError && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2"
        >
          <span>{translateError}</span>
          <button
            type="button"
            onClick={() => {
              setTranslateError('')
              setTranslateRetryTick((n) => n + 1)
            }}
            className="rounded-lg bg-amber-100 border border-amber-300 px-3 py-1 font-semibold text-amber-900 hover:bg-amber-200 cursor-pointer"
          >
            {t.retryTranslation}
          </button>
        </div>
      )}

      {/* Report Overview Header */}
      <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2A8C82]">
              {t.reportDetail}
            </span>
            {report.pii_redacted && (
              <span className="whitespace-nowrap rounded-full bg-[#ECF6F4] border border-[#CFE7E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#2A8C82]">
                {t.piiRedacted}
              </span>
            )}
            {report.ocr_used && (
              <span className="whitespace-nowrap rounded-full bg-[#EBF2F8] border border-[#CFE0EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F5D8A]">
                {t.ocrExtracted}
              </span>
            )}
            {report.manually_verified && (
              <span className="whitespace-nowrap rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                {t.manuallyVerified}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#14263D]">
            {displayReportType}
          </h1>
          <p className="mt-0.5 text-xs text-[#5C6776]">
            {t.reportDate}: {report.report_date || t.notSpecified}
            {' · '}
            {report.saved ? t.savedToHistory : t.tempSession}
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-[#14263D] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E3554] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {exportingPdf ? t.generatingPdf : t.downloadPdf}
            </button>
            {token && report.saved && report.report_id && (
              confirmDelete ? (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5">
                  <span className="text-xs font-medium text-rose-800">
                    {t.deleteReportConfirm}
                  </span>
                  <button
                    type="button"
                    disabled={deletingReport}
                    onClick={handleDeleteCurrentReport}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {deletingReport ? t.deleting : t.confirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2 py-1 text-xs font-medium text-[#4A5A6E] hover:bg-white cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  {t.deleteReportBtn}
                </button>
              )
            )}
          </div>
          {exportError && (
            <p className="text-xs text-rose-700">{exportError}</p>
          )}
        </div>
      </section>

      {/* Extraction / OCR Note */}
      {displayExtractionNote && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 text-sm text-amber-900">
          <p className="font-semibold">{t.extractionNoteTitle}</p>
          <p className="mt-1">{displayExtractionNote}</p>
        </div>
      )}

      {/* Pre-Visit Doctor Prep Card Preview */}
      <DoctorPrepCard
        parameters={parameters}
        trendNote={trendNote}
        language={language}
        translatedQuestions={activeTranslation?.doctor_questions}
        translatedTrendNote={activeTranslation?.trend_note}
        parameterDisplayMap={parameterDisplayMap}
      />

      {/* Simple Summary + Read Aloud */}
      {displaySummary.length > 0 && (
        <section className="rounded-2xl bg-white border border-[#E6E1D7] shadow-xs p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#14263D]">
              {t.simpleSummary}
            </h2>
            <button
              type="button"
              onClick={handleReadAloud}
              disabled={isSpeaking || (language !== 'en' && translating)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFE7E3] bg-[#ECF6F4] px-3.5 py-1.5 text-xs font-semibold text-[#2A8C82] hover:bg-[#DEF0EC] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span aria-hidden="true">🔊</span>
              {isSpeaking ? t.generatingAudio : t.readAloud}
            </button>
          </div>

          <ul className="mt-3 space-y-2.5">
            {displaySummary.map((bullet, idx) => (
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

      {/* Test Parameters Table with Visual Range Bars + Manual Edit / Verification */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t.testParameters}
            </h2>
            <p className="text-xs text-slate-500">{t.clickGlossaryHint}</p>
          </div>

          {!isEditingParams ? (
            <button
              type="button"
              onClick={handleStartEditing}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {t.editVerify}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddDraftRow}
                className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                {t.addRow}
              </button>
              <button
                type="button"
                onClick={handleSaveParameters}
                disabled={savingParams}
                className="rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
              >
                {savingParams ? t.savingVerify : t.saveVerify}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingParams(false)
                  setEditError('')
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          )}
        </div>

        {editError && (
          <div className="mx-6 mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
            {editError}
          </div>
        )}

        {isEditingParams ? (
          <div className="p-6 space-y-3 overflow-x-auto">
            {draftParams.map((row, idx) => (
              <div
                key={idx}
                className="grid gap-2 sm:grid-cols-12 items-center bg-slate-50 p-3 rounded-xl border border-slate-200"
              >
                <input
                  type="text"
                  value={row.test_name || ''}
                  onChange={(e) =>
                    handleDraftChange(idx, 'test_name', e.target.value)
                  }
                  placeholder={t.paramNamePlaceholder}
                  className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.value || ''}
                  onChange={(e) =>
                    handleDraftChange(idx, 'value', e.target.value)
                  }
                  placeholder={t.paramValuePlaceholder}
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.unit || ''}
                  onChange={(e) =>
                    handleDraftChange(idx, 'unit', e.target.value)
                  }
                  placeholder={t.paramUnitPlaceholder}
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.ref_range || ''}
                  onChange={(e) =>
                    handleDraftChange(idx, 'ref_range', e.target.value)
                  }
                  placeholder={t.paramRangePlaceholder}
                  className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDraftRow(idx)}
                  aria-label={t.removeParamRow}
                  className="sm:col-span-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        ) : parameters.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-600">
            {t.noParamsYet}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-3">{t.colParam}</th>
                  <th className="px-6 py-3">{t.colValue}</th>
                  <th className="px-6 py-3">{t.colRange}</th>
                  <th className="px-6 py-3">{t.colVisual}</th>
                  <th className="px-6 py-3">{t.colStatus}</th>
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
                        className="text-left text-[#2F5D8A] hover:text-[#14263D] hover:underline decoration-[#2F5D8A]/40 underline-offset-2 focus:outline-none focus:ring-2 focus:ring-[#2F5D8A] rounded cursor-pointer"
                      >
                        {language !== 'en' &&
                        parameterDisplayMap[param.test_name]?.display_name
                          ? parameterDisplayMap[param.test_name].display_name
                          : param.test_name}
                      </button>
                    </td>
                    <td className="px-6 py-3.5 text-slate-800 whitespace-nowrap font-semibold">
                      {formatDisplayValue(param.value, param.unit)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 whitespace-nowrap">
                      {param.ref_range || t.notStated}
                    </td>
                    <td className="px-6 py-3.5">
                      <RangeBar
                        value={param.value}
                        refRange={param.ref_range}
                        status={param.status}
                      />
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <StatusPill status={param.status} language={language} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Prescription Shorthand Decoder */}
      {prescriptionCodes.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
          <h2 className="text-base font-bold text-slate-900">
            {t.rxDecoderTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{t.rxDecoderNote}</p>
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

      {/* Interactive RAG Chatbot with Trusted Citations & Seamless Language Switch */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t.chatbotTitle}
            </h2>
            <p className="text-xs text-[#5C6776]">
              {t.chatbotSubtitle} ({langMeta.native})
            </p>
          </div>
          <div className="flex items-center gap-2">
            {chatTranslating && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-teal-300 border-t-teal-700 animate-spin" />
                {t.translatingChat}
              </span>
            )}
            <span className="text-xs font-medium text-slate-500">
              {report.rag_indexed ? t.faissActive : t.glossaryFallbackActive}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="max-h-96 overflow-y-auto space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
            {chatHistory.length === 0 ? (
              <div className="py-5 text-center space-y-4">
                <p className="text-sm text-slate-500">{t.chatbotEmpty}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {t.starterPrompts.map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      onClick={() => submitQuestion(promptText)}
                      className="rounded-full border border-teal-200 bg-white px-3.5 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatHistory.map((msg, idx) => {
                const displayContent =
                  msg.role === 'assistant'
                    ? msg.contentByLang?.[language] || msg.content
                    : msg.content

                const details =
                  Array.isArray(msg.source_details) &&
                  msg.source_details.length > 0
                    ? msg.source_details
                    : (msg.sources || []).map((label) => ({
                        label,
                        publisher: label.includes(':')
                          ? label.split(':')[0]
                          : 'Reference',
                        title: label,
                        url: '',
                      }))

                const isEditing = msg.role === 'user' && editingIdx === idx
                const copyKey = `report-copy-${idx}`
                const isCopied = copiedId === copyKey

                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? isEditing
                            ? 'w-full bg-white border border-[#2F5D8A] text-[#14263D] shadow-xs'
                            : 'bg-teal-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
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
                              disabled={!editDraft.trim() || chatLoading}
                              onClick={() =>
                                submitQuestion(editDraft, chatHistory.slice(0, idx))
                              }
                              className="rounded-lg bg-[#2F5D8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#244B70] disabled:opacity-60 cursor-pointer"
                            >
                              {t.saveAndSend}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{displayContent}</p>
                      )}
                      {msg.role === 'assistant' && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {speechSupported && (
                            <button
                              type="button"
                              onClick={() => toggleSpeak(`report-msg-${idx}`, displayContent, language)}
                              aria-label={
                                speakingId === `report-msg-${idx}`
                                  ? t.stopReading
                                  : t.readMessageAloud
                              }
                              aria-pressed={speakingId === `report-msg-${idx}`}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                speakingId === `report-msg-${idx}`
                                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'border-[#E6E1D7] bg-[#F8F6F2] text-[#2F5D8A] hover:bg-[#EBF2F8]'
                              }`}
                            >
                              <span aria-hidden="true">
                                {speakingId === `report-msg-${idx}` ? '⏹' : '🔊'}
                              </span>
                              {speakingId === `report-msg-${idx}`
                                ? t.stopReading
                                : t.readMessageAloud}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(copyKey, displayContent)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#E6E1D7] bg-[#F8F6F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#4A5A6E] hover:bg-[#EBF2F8] hover:text-[#2F5D8A] transition-colors cursor-pointer"
                          >
                            <span aria-hidden="true">{isCopied ? '✓' : '📋'}</span>
                            {isCopied ? t.copied : t.copy}
                          </button>
                        </div>
                      )}
                      {msg.role === 'assistant' && details.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                            {t.sourcesLabel}:
                          </span>
                          {details.map((src, sIdx) =>
                            src.url ? (
                              <a
                                key={sIdx}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={src.title || src.label}
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${publisherBadgeClass(src.publisher)}`}
                              >
                                {src.label} ↗
                              </a>
                            ) : (
                              <span
                                key={sIdx}
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${publisherBadgeClass(src.publisher)}`}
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
                          onClick={() => handleCopyMessage(copyKey, displayContent)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6776] hover:text-[#2F5D8A] transition-colors cursor-pointer"
                        >
                          <span aria-hidden="true">{isCopied ? '✓' : '📋'}</span>
                          {isCopied ? t.copied : t.copy}
                        </button>
                        <button
                          type="button"
                          disabled={chatLoading}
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

            {chatLoading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-2.5 text-sm text-slate-500">
                  {chatRetryNote || t.thinking}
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
              title={isRecording ? t.stopRecording : t.voiceHint}
              aria-label={isRecording ? t.stopRecording : t.startRecording}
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
                isTranscribing ? t.transcribing : t.chatbotPlaceholder
              }
              disabled={isTranscribing}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:bg-slate-50"
            />

            <button
              type="submit"
              disabled={!question.trim() || chatLoading || isTranscribing}
              className="shrink-0 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {t.send}
            </button>
          </form>
        </div>
      </section>

      <GlossaryModal
        parameter={selectedParam}
        language={language}
        translatedParam={
          selectedParam ? parameterDisplayMap[selectedParam.test_name] : null
        }
        onClose={() => setSelectedParam(null)}
      />
    </main>
  )
}
