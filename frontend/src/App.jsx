import { useCallback, useEffect, useRef, useState } from 'react'
import AuthModal from './components/AuthModal.jsx'
import TrendChart from './components/TrendChart.jsx'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']

const STATUS_STYLES = {
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  High: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-rose-50 text-rose-700 border-rose-200',
  'Needs Verification': 'bg-slate-100 text-slate-700 border-slate-200',
}

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDisplayValue(value, unit) {
  const val = (value ?? '').toString().trim()
  const u = (unit ?? '').toString().trim()
  if (!val) return '—'
  if (!u) return val
  if (val.toLowerCase().endsWith(u.toLowerCase())) return val
  return `${val} ${u}`
}

function StatusPill({ status }) {
  const mapped = status === 'Review' ? 'Needs Verification' : status
  const normalized = STATUS_STYLES[mapped] ? mapped : 'Needs Verification'
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[normalized]}`}
    >
      {normalized}
    </span>
  )
}

function App() {
  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [selectedParam, setSelectedParam] = useState(null)

  // Auth, sub-profiles, and history state
  const [token, setToken] = useState(() => localStorage.getItem('medexplain_token') || '')
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('medexplain_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [profiles, setProfiles] = useState([])
  const [activeProfileId, setActiveProfileId] = useState('')
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showAddProfile, setShowAddProfile] = useState(false)
  const [newProfileName, setNewProfileName] = useState('')
  const [profileError, setProfileError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [savedReports, setSavedReports] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [trendNote, setTrendNote] = useState('')
  const [exportingPdf, setExportingPdf] = useState(false)
  const [exportError, setExportError] = useState('')

  // Multilingual & audio state
  const [language, setLanguage] = useState('en')
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakError, setSpeakError] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const audioRef = useRef(null)

  // Chatbot & voice recording state
  const [question, setQuestion] = useState('')
  const [chatHistory, setChatHistory] = useState([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])
  const chatEndRef = useRef(null)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedParam(null)
        setShowAuthModal(false)
        setHistoryOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
    }
  }, [audioUrl])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, chatLoading])

  const clearActiveReportState = useCallback(() => {
    setResult(null)
    setSelectedParam(null)
    setChatHistory([])
    setChatError('')
    setSpeakError('')
    setExportError('')
    setTrendNote('')
    setQuestion('')
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return ''
    })
  }, [])

  const handleSwitchProfile = useCallback(
    (nextProfileId) => {
      if (nextProfileId === activeProfileId) return
      clearActiveReportState()
      setError('')
      setHistoryOpen(false)
      setActiveProfileId(nextProfileId)
    },
    [activeProfileId, clearActiveReportState]
  )

  const handleLogout = useCallback(() => {
    clearActiveReportState()
    setToken('')
    setUser(null)
    setProfiles([])
    setActiveProfileId('')
    setSavedReports([])
    setHistoryOpen(false)
    localStorage.removeItem('medexplain_token')
    localStorage.removeItem('medexplain_user')
  }, [clearActiveReportState])

  const fetchProfiles = useCallback(
    async (authToken) => {
      if (!authToken) return
      try {
        const res = await fetch(`${API_URL}/profiles`, {
          headers: { Authorization: `Bearer ${authToken}` },
        })
        if (res.status === 401) {
          handleLogout()
          return
        }
        const data = await res.json().catch(() => null)
        if (!res.ok) {
          setProfileError(data?.detail || `Failed to load profiles (${res.status}).`)
          return
        }
        if (Array.isArray(data?.profiles)) {
          setProfileError('')
          setProfiles(data.profiles)
          setActiveProfileId((prev) =>
            data.profiles.some((p) => p.id === prev)
              ? prev
              : data.profiles[0]?.id || ''
          )
        }
      } catch {
        setProfileError('Unable to load family profiles right now.')
      }
    },
    [handleLogout]
  )

  const fetchReports = useCallback(async (authToken, profileId) => {
    if (!authToken || !profileId) {
      setSavedReports([])
      return
    }
    setHistoryLoading(true)
    try {
      const params = new URLSearchParams({ profile_id: profileId })
      const res = await fetch(`${API_URL}/reports?${params}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.detail || `Failed to load saved reports (${res.status}).`)
        return
      }
      if (Array.isArray(data?.reports)) {
        setSavedReports(data.reports)
      }
    } catch {
      setError('Unable to load saved reports right now.')
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) {
      fetchProfiles(token)
    }
  }, [token, fetchProfiles])

  useEffect(() => {
    if (token && activeProfileId) {
      fetchReports(token, activeProfileId)
    } else {
      setSavedReports([])
    }
  }, [token, activeProfileId, fetchReports])

  const handleAuthSuccess = (payload) => {
    setToken(payload.token)
    setUser(payload.user)
    localStorage.setItem('medexplain_token', payload.token)
    localStorage.setItem('medexplain_user', JSON.stringify(payload.user))
    const nextProfiles = payload.profiles || []
    setProfiles(nextProfiles)
    setActiveProfileId(nextProfiles[0]?.id || '')
  }

  const handleCreateProfile = async (event) => {
    event.preventDefault()
    const clean = newProfileName.trim()
    if (!clean || !token) return
    setProfileError('')
    try {
      const res = await fetch(`${API_URL}/profiles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: clean, relation: 'Family' }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.detail || 'Could not create profile.')
      }
      const created = data.profile
      setProfiles((prev) => [...prev, created])
      clearActiveReportState()
      setActiveProfileId(created.id)
      setNewProfileName('')
      setShowAddProfile(false)
    } catch (err) {
      setProfileError(err.message || 'Could not create profile.')
    }
  }

  const handleDeleteReport = async (reportId) => {
    if (!token || !reportId) return
    try {
      const res = await fetch(`${API_URL}/reports/${reportId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setError(data?.detail || `Could not delete report (${res.status}).`)
        return
      }
      setSavedReports((prev) => prev.filter((r) => r.report_id !== reportId))
      if (result?.report_id === reportId) {
        clearActiveReportState()
      }
    } catch {
      setError('Unable to delete report right now.')
    }
  }

  const handleViewSavedReport = (report) => {
    setResult(report)
    setChatHistory([])
    setChatError('')
    setSpeakError('')
    setExportError('')
    setHistoryOpen(false)
  }

  const validateAndSelectFile = (file) => {
    if (!file) return
    const lowerName = file.name.toLowerCase()
    const isValid = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
    if (!isValid) {
      setError('Please select a PDF, JPG, JPEG, or PNG file.')
      setSelectedFile(null)
      return
    }
    setError('')
    setSelectedFile(file)
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    validateAndSelectFile(file)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    validateAndSelectFile(file)
  }

  const handleAnalyze = async (event) => {
    event.preventDefault()
    if (!selectedFile) {
      setError('Please choose a medical report file first.')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)
    setSelectedParam(null)
    setChatHistory([])
    setChatError('')
    setSpeakError('')
    setExportError('')
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
      setAudioUrl('')
    }

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (activeProfileId) {
        formData.append('profile_id', activeProfileId)
      }

      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const response = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        headers,
        body: formData,
      })

      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          payload?.detail || `Upload failed with status ${response.status}.`
        throw new Error(message)
      }

      setResult(payload)
      if (payload?.saved && token && activeProfileId) {
        fetchReports(token, activeProfileId)
      }
    } catch (err) {
      setError(
        err.message ||
          `Unable to reach MedExplain API at ${API_URL}. Make sure the backend is running.`
      )
    } finally {
      setLoading(false)
    }
  }

  const handleExportPdf = async () => {
    if (!result) return
    setExportingPdf(true)
    setExportError('')
    try {
      const response = await fetch(`${API_URL}/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report: result,
          trend_note: trendNote || undefined,
        }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(payload?.detail || `PDF export failed (${response.status}).`)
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
    const summaryText = (result?.summary || []).join(' ').trim()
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
        throw new Error(payload?.detail || `Speech failed (${response.status}).`)
      }

      const blob = await response.blob()
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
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
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          report_id: result?.report_id || null,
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

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setChatError('Voice recording is not supported in this browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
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
            throw new Error(payload?.detail || `Transcription failed (${response.status}).`)
          }
          if (payload?.text) {
            setQuestion((prev) => (prev ? `${prev} ${payload.text}` : payload.text))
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

  const parameters = result?.parameters || []
  const summary = result?.summary || []
  const prescriptionCodes = result?.prescription_codes || []
  const activeProfile = profiles.find((p) => p.id === activeProfileId)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Always-visible educational disclaimer banner */}
      <div
        role="note"
        className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-amber-900"
      >
        Educational support only — not a diagnostic tool. Please consult a
        qualified healthcare professional.
      </div>

      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              M
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                MedExplain
              </h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Plain-language medical report understanding &amp; patient education
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Language Toggle */}
            <div
              role="group"
              aria-label="Language toggle"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('te')}
                className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                  language === 'te'
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                తెలుగు
              </button>
            </div>

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  History ({savedReports.length})
                </button>
                <span className="hidden sm:inline text-xs font-medium text-slate-600">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                >
                  Log out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>

        {/* Family Sub-Profile Switcher when logged in */}
        {user && (
          <div className="border-t border-slate-100 bg-slate-50/70">
            <div className="mx-auto max-w-5xl px-4 sm:px-6 py-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 mr-1">
                Profile:
              </span>
              {profiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSwitchProfile(profile.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    activeProfileId === profile.id
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                  }`}
                >
                  {profile.name}
                </button>
              ))}

              {showAddProfile ? (
                <form
                  onSubmit={handleCreateProfile}
                  className="inline-flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="e.g., Amma, Nanna"
                    className="w-32 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs focus:border-teal-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddProfile(false)
                      setNewProfileName('')
                      setProfileError('')
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 px-1 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAddProfile(true)}
                  className="rounded-full border border-dashed border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-teal-400 hover:text-teal-700 cursor-pointer"
                >
                  + Add Profile
                </button>
              )}

              {profileError && (
                <span className="text-xs text-rose-700 ml-2">{profileError}</span>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 space-y-6">
        {/* Upload Card */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Upload a Medical Report
            </h2>
            {user && activeProfile && (
              <span className="text-xs font-medium text-teal-700">
                Saving to profile: {activeProfile.name}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Supports digital PDFs (recommended) as well as JPG and PNG files.
            Personal identifiers are masked before AI analysis.
          </p>

          <form onSubmit={handleAnalyze} className="mt-4 space-y-4">
            <label
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`block rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-teal-500 bg-teal-50'
                  : 'border-slate-300 bg-slate-50 hover:border-teal-400 hover:bg-slate-100/70'
              }`}
            >
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-teal-600">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                  />
                </svg>
              </div>
              {selectedFile ? (
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatFileSize(selectedFile.size)} &middot; Click to choose
                    a different file
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    Click to upload or drag and drop your report
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    PDF, JPG, JPEG, or PNG (up to 10 MB)
                  </p>
                </div>
              )}
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="submit"
                disabled={loading || !selectedFile}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {loading && (
                  <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                )}
                {loading ? 'Analyzing report...' : 'Analyze Report'}
              </button>
              {selectedFile && !loading && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null)
                    setError('')
                  }}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Clear file
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Results Section */}
        {result && (
          <div className="space-y-6">
            {/* Report Header + Download Summary PDF */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                  Report Overview
                </p>
                <h2 className="mt-1 text-2xl font-bold text-slate-900">
                  {result.report_type || 'General Lab Report'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Report Date: {result.report_date || 'Not specified'}
                  {result.saved ? ' · Saved to history' : ''}
                </p>
              </div>

              <div className="flex flex-col sm:items-end gap-1.5">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {exportingPdf ? 'Generating PDF...' : 'Download Summary PDF'}
                </button>
                {exportError && (
                  <p className="text-xs text-rose-700">{exportError}</p>
                )}
              </div>
            </section>

            {/* Fallback Extraction Note (images / scanned PDFs) */}
            {result.extraction_note && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 text-sm text-amber-900">
                <p className="font-semibold">Note on File Extraction</p>
                <p className="mt-1">{result.extraction_note}</p>
              </div>
            )}

            {/* Simple Summary Card with Read Aloud */}
            {summary.length > 0 && (
              <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-slate-900">
                    Simple Summary
                  </h3>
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

            {/* Prescription Shorthand Decoder Card */}
            {prescriptionCodes.length > 0 && (
              <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6">
                <h3 className="text-base font-semibold text-slate-900">
                  Prescription Shorthand Decoder
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Educational reference only — never change dosing without
                  consulting your doctor or pharmacist.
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

            {/* Interactive Medical Report Chatbot */}
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Ask MedExplain Chatbot
                  </h3>
                  <p className="text-xs text-slate-500">
                    Answers grounded in trusted medical definitions and your
                    redacted report ({language === 'te' ? 'తెలుగు' : 'English'})
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {result.rag_indexed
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
                        {language === 'te' ? 'సమాధానం సిద్ధం అవుతోంది...' : 'Thinking...'}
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

                <form
                  onSubmit={handleSendQuestion}
                  className="flex items-center gap-2"
                >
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

            {/* Parameters Table */}
            {parameters.length > 0 && (
              <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <h3 className="text-base font-semibold text-slate-900">
                    Test Parameters
                  </h3>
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
          </div>
        )}

        {/* Historical Trend Comparison Chart */}
        {user && activeProfileId && savedReports.length > 0 && (
          <TrendChart
            apiUrl={API_URL}
            token={token}
            profileId={activeProfileId}
            reports={savedReports}
            onTrendNoteChange={setTrendNote}
          />
        )}
      </main>

      {/* Report History Slide-Over Drawer */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saved Report History"
          onClick={() => setHistoryOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-white shadow-xl flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Report History
                </h2>
                <p className="text-xs text-slate-500">
                  Profile: {activeProfile?.name || 'Self'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close report history"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {historyLoading ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  Loading saved reports...
                </p>
              ) : savedReports.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No saved reports yet for this profile.
                </p>
              ) : (
                savedReports.map((report) => (
                  <div
                    key={report.report_id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {report.report_type || 'General Lab Report'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {report.report_date ||
                            String(report.created_at || '').slice(0, 10) ||
                            'Date unknown'}{' '}
                          &middot; {(report.parameters || []).length} parameters
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleViewSavedReport(report)}
                        className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(report.report_id)}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {showAuthModal && (
        <AuthModal
          apiUrl={API_URL}
          onClose={() => setShowAuthModal(false)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {/* Click-to-Explain Glossary Modal */}
      {selectedParam && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="glossary-modal-title"
          onClick={() => setSelectedParam(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                  Glossary Card
                </p>
                <h4
                  id="glossary-modal-title"
                  className="mt-0.5 text-lg font-bold text-slate-900"
                >
                  {selectedParam.test_name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedParam(null)}
                aria-label="Close glossary card"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18 18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm">
                <div>
                  <span className="text-slate-500">Value: </span>
                  <span className="font-semibold text-slate-900">
                    {formatDisplayValue(selectedParam.value, selectedParam.unit)}
                  </span>
                </div>
                <span className="text-slate-300">|</span>
                <div>
                  <span className="text-slate-500">Lab Range: </span>
                  <span className="font-medium text-slate-800">
                    {selectedParam.ref_range || 'Not stated'}
                  </span>
                </div>
                <span className="ml-auto">
                  <StatusPill status={selectedParam.status} />
                </span>
              </div>

              <div>
                <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  In Simple Terms
                </h5>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                  {selectedParam.simple_explanation}
                </p>
              </div>

              <div className="rounded-xl bg-teal-50 border border-teal-200 p-4">
                <h5 className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                  Glossary Tip
                </h5>
                <p className="mt-1 text-sm leading-relaxed text-teal-900">
                  {selectedParam.glossary_tip}
                </p>
              </div>

              <p className="text-xs text-slate-500">
                Educational note only — discuss this result with a qualified
                healthcare professional.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
