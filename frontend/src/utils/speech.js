import { useCallback, useEffect, useState } from 'react'

export const SPEECH_LOCALES = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  ur: 'ur-PK',
}

export function getSpeechLocale(language = 'en') {
  const code = String(language || 'en').trim().toLowerCase()
  return SPEECH_LOCALES[code] || 'en-IN'
}

/**
 * Strip markdown syntax so browser speechSynthesis reads replies naturally.
 */
export function stripMarkdownForSpeech(rawText = '') {
  return String(rawText || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/_([^_\n]+)_/g, '$1')
    .replace(/[*#_~]+/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function pickVoiceForLocale(voices = [], locale = 'en-IN') {
  if (!Array.isArray(voices) || voices.length === 0) return null
  const target = String(locale || 'en-IN').toLowerCase()
  const langPrefix = target.split('-')[0]

  const exact = voices.find((v) => String(v?.lang || '').toLowerCase() === target)
  if (exact) return exact

  const prefixMatch = voices.find((v) =>
    String(v?.lang || '').toLowerCase().startsWith(`${langPrefix}-`)
  )
  if (prefixMatch) return prefixMatch

  return (
    voices.find((v) => String(v?.lang || '').toLowerCase() === langPrefix) || null
  )
}

export function useSpeechSynthesis(language = 'en') {
  const isSupported =
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'

  const [speakingId, setSpeakingId] = useState(null)

  const stopSpeech = useCallback(() => {
    if (isSupported) {
      window.speechSynthesis.cancel()
    }
    setSpeakingId(null)
  }, [isSupported])

  // Stop speech when unmounting the page or changing active language
  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel()
      }
    }
  }, [isSupported])

  useEffect(() => {
    stopSpeech()
  }, [language, stopSpeech])

  const toggleSpeak = useCallback(
    (messageId, rawText, langOverride) => {
      if (!isSupported) return

      // Clicking the active message again stops playback cleanly
      if (speakingId === messageId) {
        stopSpeech()
        return
      }

      const cleaned = stripMarkdownForSpeech(rawText)
      window.speechSynthesis.cancel()
      if (!cleaned) {
        setSpeakingId(null)
        return
      }

      const locale = getSpeechLocale(langOverride || language)
      const utterance = new window.SpeechSynthesisUtterance(cleaned)
      utterance.lang = locale

      const voices = window.speechSynthesis.getVoices?.() || []
      const matchedVoice = pickVoiceForLocale(voices, locale)
      if (matchedVoice) {
        utterance.voice = matchedVoice
      }

      utterance.onend = () => {
        setSpeakingId((prev) => (prev === messageId ? null : prev))
      }
      utterance.onerror = () => {
        setSpeakingId((prev) => (prev === messageId ? null : prev))
      }

      setSpeakingId(messageId)
      window.speechSynthesis.speak(utterance)
    },
    [isSupported, language, speakingId, stopSpeech]
  )

  return {
    speakingId,
    isSupported,
    toggleSpeak,
    stopSpeech,
  }
}
