import { useEffect } from 'react'
import { formatDisplayValue } from '../utils/formatters.js'
import StatusPill from './StatusPill.jsx'

export default function GlossaryModal({ parameter, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  if (!parameter) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-modal-title"
      onClick={onClose}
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
              {parameter.test_name}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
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
                {formatDisplayValue(parameter.value, parameter.unit)}
              </span>
            </div>
            <span className="text-slate-300">|</span>
            <div>
              <span className="text-slate-500">Lab Range: </span>
              <span className="font-medium text-slate-800">
                {parameter.ref_range || 'Not stated'}
              </span>
            </div>
            <span className="ml-auto">
              <StatusPill status={parameter.status} />
            </span>
          </div>

          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              In Simple Terms
            </h5>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {parameter.simple_explanation}
            </p>
          </div>

          <div className="rounded-xl bg-teal-50 border border-teal-200 p-4">
            <h5 className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              Glossary Tip
            </h5>
            <p className="mt-1 text-sm leading-relaxed text-teal-900">
              {parameter.glossary_tip}
            </p>
          </div>

          <p className="text-xs text-slate-500">
            Educational note only — discuss this result with a qualified
            healthcare professional.
          </p>
        </div>
      </div>
    </div>
  )
}
