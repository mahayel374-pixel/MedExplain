import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (rel) => readFileSync(resolve(root, rel), 'utf8')

test('all patient workspace routes are wrapped in ProtectedRoute', () => {
  const appSrc = read('src/App.jsx')
  assert.match(appSrc, /export function ProtectedRoute/)
  assert.match(appSrc, /to="\/login"/)
  assert.match(appSrc, /state=\{\{ from: location\.pathname \}\}/)

  const protectedPaths = [
    '/dashboard',
    '/reports',
    '/reports/:id',
    '/trends',
    '/assistant',
    '/doctor-prep',
    '/family',
    '/settings',
  ]
  for (const routePath of protectedPaths) {
    const escaped = routePath.replace(/[/:]/g, '\\$&')
    const re = new RegExp(
      `path="${escaped}"[\\s\\S]{0,160}<ProtectedRoute>[\\s\\S]{0,120}<AppShell>`
    )
    assert.match(appSrc, re, `Route ${routePath} must be wrapped in <ProtectedRoute><AppShell>`)
  }

  for (const pubPath of ['/', '/login', '/register']) {
    const escaped = pubPath.replace(/\//g, '\\/')
    const re = new RegExp(
      `path="${escaped}"[\\s\\S]{0,120}<PublicLayout>`
    )
    assert.match(appSrc, re, `Public route ${pubPath} must stay inside <PublicLayout>`)
  }
})

test('AuthPage redirects back to requested route and removes guest dashboard link', () => {
  const authSrc = read('src/pages/AuthPage.jsx')
  assert.match(authSrc, /const redirectTarget = location\.state\?\.from \|\| '\/dashboard'/)
  assert.match(authSrc, /navigate\(redirectTarget, \{ replace: true \}\)/)
  assert.doesNotMatch(authSrc, /Continue to Dashboard without an account/)
})

test('Navbar hides workspace links when logged out', () => {
  const navSrc = read('src/components/Navbar.jsx')
  assert.match(navSrc, /\{user && \(\s*<>[\s\S]*to="\/dashboard"[\s\S]*to="\/reports"[\s\S]*to="\/trends"/)
})

test('AppShell uses requested sidebar labels and desktop account menu', () => {
  const shellSrc = read('src/components/AppShell.jsx')
  for (const label of [
    'Overview',
    'My Reports',
    'Health Trends',
    'AI Health Assistant',
    'Doctor Prep',
    'Family Profiles',
    'Settings',
  ]) {
    assert.ok(shellSrc.includes(`label: '${label}'`), `Missing sidebar label: ${label}`)
  }
  assert.match(shellSrc, /aria-label="Open account menu"/)
  assert.match(shellSrc, /Account &amp; Privacy Settings/)
})

test('profile switching resets state in DoctorPrepPage, TrendsPage, AssistantPage, and ReportDetailPage', () => {
  const docPrep = read('src/pages/DoctorPrepPage.jsx')
  assert.match(docPrep, /profileRevision/)
  assert.match(docPrep, /setCustomQuestions\(\[\]\)/)
  assert.match(docPrep, /setCustomNote\(''\)/)
  assert.match(docPrep, /setSelectedId\(''\)/)

  const trends = read('src/pages/TrendsPage.jsx')
  assert.match(trends, /profileRevision/)
  assert.match(trends, /setBeforeId\(''\)/)
  assert.match(trends, /setAfterId\(''\)/)

  const assistant = read('src/pages/AssistantPage.jsx')
  assert.match(assistant, /profileRevision/)
  assert.match(assistant, /setHistory\(\[\]\)/)

  const detail = read('src/pages/ReportDetailPage.jsx')
  assert.match(detail, /profileRevision/)
  assert.match(detail, /setChatHistory\(\[\]\)/)
  assert.match(detail, /setSelectedParam\(null\)/)
})

test('SettingsPage removes non-functional preview toggles and wearable cards', () => {
  const settings = read('src/pages/SettingsPage.jsx')
  for (const forbidden of [
    'UI Preview',
    'Coming Soon',
    'App PIN lock',
    'Biometric unlock',
    'Medicine reminders',
    'Hydration reminders',
    'Apple Watch',
    'Wear OS',
    'Fitness Trackers',
    'Planned / Ready to Connect',
  ]) {
    assert.ok(!settings.includes(forbidden), `SettingsPage should not include: ${forbidden}`)
  }
  assert.match(settings, /Remember login on this device/)
  assert.match(settings, /no phone number stored/i)
  assert.match(settings, /Manage in My Reports/)
  assert.match(settings, /Manage in Family Profiles/)
})

test('DashboardPage includes requested Welcome Banner, upload progress, and delete confirmation', () => {
  const dash = read('src/pages/DashboardPage.jsx')
  const normalized = dash.replace(/\s+/g, ' ')
  assert.ok(normalized.includes('Understand Your Health Reports with Confidence'))
  assert.ok(
    normalized.includes(
      'Upload your medical reports and understand your laboratory results in simple English or Telugu.'
    )
  )
  assert.ok(normalized.includes('Upload a Report'))
  assert.ok(normalized.includes('View Previous Reports'))
  assert.match(dash, /XMLHttpRequest/)
  assert.match(dash, /upload\.onprogress/)
  assert.match(dash, /confirmDeleteId/)
})

test('speech helper maps all 8 languages, strips markdown, and matches voices', async () => {
  const {
    SPEECH_LOCALES,
    getSpeechLocale,
    pickVoiceForLocale,
    stripMarkdownForSpeech,
  } = await import('../src/utils/speech.js')

  assert.deepEqual(SPEECH_LOCALES, {
    en: 'en-IN',
    te: 'te-IN',
    hi: 'hi-IN',
    ta: 'ta-IN',
    kn: 'kn-IN',
    ml: 'ml-IN',
    mr: 'mr-IN',
    ur: 'ur-PK',
  })
  assert.equal(getSpeechLocale('te'), 'te-IN')
  assert.equal(getSpeechLocale('unknown'), 'en-IN')

  const cleaned = stripMarkdownForSpeech(
    '## Summary\n**Hemoglobin** is `13.2` g/dL. See [MedlinePlus](https://medlineplus.gov).\n- Stay hydrated'
  )
  assert.equal(
    cleaned,
    'Summary Hemoglobin is 13.2 g/dL. See MedlinePlus. Stay hydrated'
  )

  const voices = [
    { name: 'EN US', lang: 'en-US' },
    { name: 'TE IN', lang: 'te-IN' },
    { name: 'HI', lang: 'hi-IN' },
  ]
  assert.equal(pickVoiceForLocale(voices, 'te-IN')?.name, 'TE IN')
  assert.equal(pickVoiceForLocale(voices, 'en-IN')?.name, 'EN US')
  assert.equal(pickVoiceForLocale(voices, 'kn-IN'), null)
})

test('ReportDetailPage and AssistantPage wire per-message Read Aloud buttons', () => {
  for (const rel of [
    'src/pages/ReportDetailPage.jsx',
    'src/pages/AssistantPage.jsx',
  ]) {
    const src = read(rel)
    assert.match(src, /useSpeechSynthesis\(language\)/)
    assert.match(src, /toggleSpeak\(/)
    assert.match(src, /stopSpeech\(\)/)
    assert.match(src, /t\.readMessageAloud/)
    assert.match(src, /t\.stopReading/)
    assert.match(src, /aria-pressed=/)
  }

  const i18n = read('src/utils/i18n.js')
  assert.match(i18n, /readMessageAloud: 'Read Aloud'/)
  assert.match(i18n, /stopReading: 'Stop'/)
  assert.match(i18n, /readMessageAloud: 'వినండి'/)
  assert.match(i18n, /stopReading: 'ఆపు'/)
})
