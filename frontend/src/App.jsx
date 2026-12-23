import { useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

function App() {
  const [status, setStatus] = useState('idle') // idle | checking | ready | error
  const [detail, setDetail] = useState('API readiness has not been checked yet.')

  const checkApiHealth = async () => {
    setStatus('checking')
    setDetail(`Checking ${API_URL}/health...`)

    try {
      const response = await fetch(`${API_URL}/health`)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const data = await response.json()
      if (data?.status === 'ok') {
        setStatus('ready')
        setDetail(`Connected to MedExplain API (${API_URL})`)
      } else {
        setStatus('error')
        setDetail(`Unexpected health response from ${API_URL}`)
      }
    } catch (err) {
      setStatus('error')
      setDetail(`API unavailable at ${API_URL} (${err.message})`)
    }
  }

  const badgeStyles = {
    idle: 'bg-slate-100 text-slate-700 border-slate-200',
    checking: 'bg-blue-50 text-blue-700 border-blue-200',
    ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    error: 'bg-rose-50 text-rose-700 border-rose-200',
  }

  const badgeLabels = {
    idle: 'Not Checked',
    checking: 'Checking...',
    ready: 'API Ready',
    error: 'API Unreachable',
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-center text-sm text-amber-900">
        MedExplain is an educational support system, not a diagnostic tool.
        Please consult a qualified healthcare professional.
      </div>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                MedExplain
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                GenAI Medical Report Understanding &amp; Patient Education System
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${badgeStyles[status]}`}
            >
              {badgeLabels[status]}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-6">
            <p className="text-sm text-slate-700">{detail}</p>
          </div>

          <button
            type="button"
            onClick={checkApiHealth}
            disabled={status === 'checking'}
            className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {status === 'checking' ? 'Checking API...' : 'Check API Readiness'}
          </button>
        </div>
      </main>
    </div>
  )
}

export default App
