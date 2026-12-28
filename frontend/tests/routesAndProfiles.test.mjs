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

test('Navbar hides workspace links when logged out and uses i18n', () => {
  const navSrc = read('src/components/Navbar.jsx')
  assert.match(navSrc, /\{user && \(\s*<>[\s\S]*to="\/dashboard"[\s\S]*to="\/reports"[\s\S]*to="\/trends"/)
  assert.match(navSrc, /getText\(language\)/)
})

test('ONLY English (en) and Telugu (te) are supported across i18n and speech', async () => {
  const { SUPPORTED_LANGUAGES, UI_TEXT } = await import('../src/utils/i18n.js')
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ['en', 'te']
  )
  assert.deepEqual(Object.keys(UI_TEXT).sort(), ['en', 'te'])

  // Ensure every top-level key in English exists in Telugu
  for (const key of Object.keys(UI_TEXT.en)) {
    assert.ok(key in UI_TEXT.te, `Missing Telugu translation key: ${key}`)
  }

  const i18nSrc = read('src/utils/i18n.js')
  for (const removed of ['हिन्दी', 'தமிழ்', 'ಕನ್ನಡ', 'മലയാളം', 'मराठी', 'اردو']) {
    assert.ok(!i18nSrc.includes(removed), `Removed language still present: ${removed}`)
  }
})

test('AppShell uses i18n sidebar labels and desktop account menu', async () => {
  const { UI_TEXT } = await import('../src/utils/i18n.js')
  const shellSrc = read('src/components/AppShell.jsx')
  assert.match(shellSrc, /t\.nav\[item\.key\]/)
  assert.match(shellSrc, /t\.nav\.openAccountMenu/)
  assert.match(shellSrc, /t\.nav\.accountSettings/)

  for (const key of ['dashboard', 'reports', 'trends', 'assistant', 'doctorPrep', 'family', 'settings']) {
    assert.ok(UI_TEXT.en.nav[key], `Missing EN nav key: ${key}`)
    assert.ok(UI_TEXT.te.nav[key], `Missing TE nav key: ${key}`)
  }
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

test('SettingsPage keeps only real settings with full i18n', () => {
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
  assert.match(settings, /sp\.rememberLabel/)
  assert.match(settings, /sp\.phonePrivacyNote/)
  assert.match(settings, /sp\.manageReportsBtn/)
  assert.match(settings, /sp\.manageProfilesBtn/)
})

test('DashboardPage includes i18n Welcome Banner, XHR upload progress, and delete confirmation', async () => {
  const { UI_TEXT } = await import('../src/utils/i18n.js')
  assert.equal(
    UI_TEXT.en.dashboard.bannerHeading,
    'Understand Your Health Reports with Confidence'
  )
  assert.equal(
    UI_TEXT.en.dashboard.bannerDesc,
    'Upload your medical reports and understand your laboratory results in simple English or Telugu.'
  )
  assert.ok(UI_TEXT.te.dashboard.bannerHeading)
  assert.ok(UI_TEXT.te.dashboard.bannerDesc)

  const dash = read('src/pages/DashboardPage.jsx')
  assert.match(dash, /d\.bannerHeading/)
  assert.match(dash, /fileInputRef\.current\?\.click\(\)/)
  assert.match(dash, /XMLHttpRequest/)
  assert.match(dash, /upload\.onprogress/)
  assert.match(dash, /confirmDeleteId/)
  assert.match(dash, /handleConfirmDelete/)
})

test('speech helper maps strictly en and te, strips markdown, and matches voices', async () => {
  const {
    SPEECH_LOCALES,
    getSpeechLocale,
    pickVoiceForLocale,
    stripMarkdownForSpeech,
  } = await import('../src/utils/speech.js')

  assert.deepEqual(SPEECH_LOCALES, {
    en: 'en-IN',
    te: 'te-IN',
  })
  assert.equal(getSpeechLocale('te'), 'te-IN')
  assert.equal(getSpeechLocale('hi'), 'en-IN')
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
  ]
  assert.equal(pickVoiceForLocale(voices, 'te-IN')?.name, 'TE IN')
  assert.equal(pickVoiceForLocale(voices, 'en-IN')?.name, 'EN US')
})

test('ReportDetailPage and AssistantPage wire Read Aloud, Telugu transcribe language, and ReportDetail Delete', () => {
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
    assert.match(src, /append\('language', language\)/)
  }

  const detail = read('src/pages/ReportDetailPage.jsx')
  assert.match(detail, /handleDeleteCurrentReport/)
  assert.match(detail, /t\.deleteReportBtn/)
  assert.match(detail, /navigate\('\/reports', \{ replace: true \}\)/)
})

test('ReportDetailPage and AssistantPage wire Copy and Edit message controls with i18n', async () => {
  const { UI_TEXT } = await import('../src/utils/i18n.js')
  assert.equal(UI_TEXT.en.copy, 'Copy')
  assert.equal(UI_TEXT.en.copied, 'Copied!')
  assert.equal(UI_TEXT.en.edit, 'Edit')
  assert.equal(UI_TEXT.en.saveAndSend, 'Save & Send')
  assert.equal(UI_TEXT.te.copied, 'కాపీ చేయబడింది!')
  assert.ok(UI_TEXT.te.copy)
  assert.ok(UI_TEXT.te.edit)
  assert.ok(UI_TEXT.te.saveAndSend)

  for (const rel of [
    'src/pages/ReportDetailPage.jsx',
    'src/pages/AssistantPage.jsx',
  ]) {
    const src = read(rel)
    assert.match(src, /navigator\.clipboard\.writeText/)
    assert.match(src, /handleCopyMessage/)
    assert.match(src, /handleStartEditMessage/)
    assert.match(src, /handleCancelEditMessage/)
    assert.match(src, /t\.saveAndSend/)
    assert.match(src, /t\.copied/)
    assert.match(src, /slice\(0, idx\)/)
  }
})

test('AppShell renders floating AI Assistant button hidden on /assistant and /reports/:id', async () => {
  const { UI_TEXT } = await import('../src/utils/i18n.js')
  assert.equal(UI_TEXT.en.nav.askAssistantFab, 'Ask AI Assistant')
  assert.equal(UI_TEXT.te.nav.askAssistantFab, 'AI సహాయకుడిని అడగండి')

  const shell = read('src/components/AppShell.jsx')
  assert.match(shell, /fixed bottom-5 right-5 z-40/)
  assert.match(shell, /location\.pathname === '\/assistant'/)
  assert.match(shell, /\^\\\/reports\\\/\[\^\/\]\+/)
  assert.match(shell, /t\.nav\.askAssistantFab/)
  assert.match(shell, /from-\[#2A8C82\] to-\[#1E4B6E\]/)
  assert.match(shell, /ring-2 ring-white\/80/)
  assert.match(shell, /bg-emerald-400/)
  assert.match(shell, /hover:scale-105/)
})

test('resolveApiUrl prioritizes VITE_API_BASE_URL, strips trailing slashes, and uses Render fallback in prod', async () => {
  const { resolveApiUrl } = await import('../src/utils/formatters.js')
  assert.equal(
    resolveApiUrl({ VITE_API_BASE_URL: 'https://api.example.com///', PROD: true }),
    'https://api.example.com'
  )
  assert.equal(
    resolveApiUrl({ VITE_API_URL: 'https://legacy.example.com/', PROD: true }),
    'https://legacy.example.com'
  )
  assert.equal(
    resolveApiUrl({
      VITE_API_BASE_URL: 'https://primary.example.com/',
      VITE_API_URL: 'https://legacy.example.com/',
      PROD: true,
    }),
    'https://primary.example.com'
  )
  assert.equal(
    resolveApiUrl({ PROD: true }),
    'https://medexplain-yny9.onrender.com'
  )
  assert.equal(resolveApiUrl({ PROD: false }), 'http://localhost:8000')
})
