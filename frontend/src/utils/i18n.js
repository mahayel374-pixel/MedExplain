export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
]

export function getLanguageMeta(code) {
  return code === 'te' ? SUPPORTED_LANGUAGES[1] : SUPPORTED_LANGUAGES[0]
}

export const UI_TEXT = {
  en: {
    brandName: 'MedExplain',
    brandTagline: 'Calm Report Understanding',
    workspaceTagline: 'Health Workspace',
    disclaimerBanner:
      'Educational support only — not a diagnostic tool. Always consult a qualified healthcare professional.',
    languageLabel: 'Language',
    preferredLanguage: 'Preferred Language',
    loading: 'Loading...',
    save: 'Save',
    saving: 'Saving...',
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    deleting: 'Deleting...',
    remove: 'Remove',
    open: 'Open',
    viewDetails: 'View Details',
    pdf: 'PDF',
    pdfBusy: 'PDF...',
    logout: 'Log out',
    signIn: 'Sign In',
    register: 'Register',
    getStarted: 'Get Started',
    getStartedFree: 'Get Started Free',
    openDashboard: 'Open Dashboard',
    backToDashboard: 'Back to Overview',
    activeProfilePrefix: 'Active profile',
    profileSuffix: 'profile',
    dateLocale: 'en-IN',
    selfLabel: 'Self',
    notSpecified: 'Not specified',
    dateUnknown: 'Date unknown',
    parametersCount: (n) => `${n} parameters`,
    flaggedCount: (n) => `${n} flagged`,
    allInRange: 'All in range',
    retryTranslation: 'Retry Translation',
    voiceNotSupported: 'Voice recording is not supported in this browser.',
    micDenied: 'Microphone permission was denied or unavailable.',
    startRecording: 'Start voice recording',
    stopRecording: 'Stop recording',
    voiceHint: 'Ask with voice (English / Telugu)',

    // Processing labels
    processingStatus: {
      Verified: 'Verified',
      'OCR Extracted': 'OCR Extracted',
      Analyzed: 'Analyzed',
    },

    // Navigation & Shell
    nav: {
      home: 'Home',
      dashboard: 'Overview',
      reports: 'My Reports',
      trends: 'Health Trends',
      assistant: 'AI Health Assistant',
      doctorPrep: 'Doctor Prep',
      family: 'Family Profiles',
      settings: 'Settings',
      accountSettings: 'Account & Privacy Settings',
      collapseSidebar: 'Collapse sidebar',
      expandSidebar: 'Expand sidebar',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      openAccountMenu: 'Open account menu',
      signInSave: 'Sign In / Save History',
    },

    // Landing Page
    landing: {
      pill: 'Calm Healthcare Education · MedlinePlus / NIH / WHO Grounded',
      heroTitleStart: 'Understand your lab reports with',
      heroTitleAccent: 'clarity and calm.',
      heroDesc:
        'Medical PDFs are packed with dense abbreviations, units, and shifting lab ranges. MedExplain turns reports into structured, privacy-preserving patient education with trusted citations, trend comparisons, and English & Telugu voice support.',
      sampleLabel: 'Sample Preview',
      sampleTitle: 'Complete Blood Count (CBC)',
      sampleRangeLabel: 'Range',
      sampleSources: 'Sources',
      sampleDoctorReady: 'Doctor Prep Ready',
      whyEyebrow: 'Purpose-Built Healthcare Workspace',
      whyTitle: 'Why MedExplain?',
      whySubtitle:
        "General AI tools aren't built for sensitive lab reports, bilingual families, or repeatable clinical range verification.",
      colCapability: 'Capability',
      colMedexplain: 'MedExplain',
      colGeneric: 'Generic AI Tools',
      comparisonRows: [
        {
          feature: 'PII Auto-Redaction before AI & tracing',
          medexplain: 'Built-in automatically',
          generic: 'Manual editing required',
        },
        {
          feature: 'Trusted Medical Citations (MedlinePlus / NIH / WHO)',
          medexplain: 'Clickable RAG source badges',
          generic: 'Generic / ungrounded responses',
        },
        {
          feature: 'Lab Range Verification & Visual Range Bars',
          medexplain: 'Deterministic check + bar',
          generic: 'Text estimate only',
        },
        {
          feature: 'Family Sub-Profiles & Before/After Comparison',
          medexplain: 'Isolated profiles + Trends',
          generic: 'Mixed single chat thread',
        },
        {
          feature: 'Pre-Visit Doctor Prep Card PDF Export',
          medexplain: 'One-click printable PDF',
          generic: 'Copy-paste plain text',
        },
        {
          feature: 'English & Telugu + Voice Q&A',
          medexplain: 'Whisper + Read Aloud integrated',
          generic: 'No dedicated report UI',
        },
      ],
      problemEyebrow: 'The Problem',
      problemTitle:
        "Waiting for an appointment shouldn't mean guessing what your numbers mean.",
      problemBodyStart:
        'Patients often receive PDFs filled with medical jargon, prescription codes like',
      problemBodyMid: 'or',
      problemBodyEnd:
        'and changing lab ranges across clinics — often only in English. MedExplain bridges that gap with calm, structured, privacy-preserving education that always keeps your doctor in the loop.',
      howEyebrow: 'How It Works',
      howTitle: 'From dense lab PDF to doctor-ready summary in 3 steps',
      steps: [
        {
          step: '01',
          title: 'Upload Your Report',
          description:
            'Upload a digital PDF, scanned PDF, or JPG/PNG photo (Groq Vision OCR). Names, phones, emails, addresses, and lab IDs are masked before AI processing.',
        },
        {
          step: '02',
          title: 'Review Clear Parameter Checks',
          description:
            'Values are checked deterministically against printed lab ranges with visual range bars and Normal, High, Low, or Needs Verification badges.',
        },
        {
          step: '03',
          title: 'Ask Questions & Prep for Your Visit',
          description:
            'Chat in English or Telugu with MedlinePlus, NIH & WHO citations, compare before-vs-after reports, and export a Doctor Prep PDF.',
        },
      ],
      featuresEyebrow: 'Built for Patients & Families',
      featuresTitle:
        'Calm, organized tools for every stage of a health checkup',
      features: [
        {
          title: 'Trusted RAG Citations (MedlinePlus, NIH, WHO)',
          description:
            'Every assistant response cites authoritative public health references with clickable links — calm, grounded education without guesswork.',
        },
        {
          title: 'Privacy-First PII Auto-Redact',
          description:
            'Patient names, doctor names, DOBs, emails, phone numbers, Aadhaar-style IDs, lab IDs, and addresses are masked before AI or Langfuse tracing.',
        },
        {
          title: 'English & Telugu + Voice Support',
          description:
            'Switch smoothly between English and Telugu across the entire interface, report summaries, voice input, and Read Aloud playback.',
        },
        {
          title: 'Before vs. After Report Comparison',
          description:
            'Compare any two saved reports side-by-side to see what improved, stayed stable, or needs clarification — flagging unit or range shifts.',
        },
        {
          title: 'Family Sub-Profiles (Strict Isolation)',
          description:
            'Keep records separated for Self, Amma, Nanna, and loved ones. Switching profiles clears active report and chat state cleanly.',
        },
        {
          title: 'Pre-Visit Doctor Prep Card PDF',
          description:
            'Download a clean summary with out-of-range markers, trend notes, and focused questions tailored for your next appointment.',
        },
      ],
      ctaTitle: 'Ready to explore the health dashboard?',
      ctaDesc:
        'Sign in to manage reports, compare trends, listen to summaries, and export Doctor Prep PDFs for your family.',
      createFreeAccount: 'Create Free Account',
      footer:
        'MedExplain is an educational patient support platform — not a medical device or diagnostic tool. Always consult a qualified healthcare professional.',
    },

    // Auth Page
    auth: {
      eyebrow: 'MedExplain Account',
      leftTitle: 'Private, organized health records for your family.',
      leftDesc:
        'Manage separate sub-profiles (Self, Amma, Nanna), compare lab reports side-by-side, and prepare calm questions for every clinic visit.',
      leftBullet1: 'Email-only account (no phone number stored)',
      leftBullet2: 'PII masked before AI processing & tracing',
      leftBullet3: 'Full English & Telugu interface support',
      registerHeading: 'Create your account',
      loginHeading: 'Welcome back',
      registerSub: 'A default "Self" profile is created automatically.',
      loginSub: 'Sign in to access your saved documents and family profiles.',
      fullName: 'Full Name',
      namePlaceholder: 'e.g., Priya Sharma',
      email: 'Email Address',
      emailPlaceholder: 'you@example.com',
      password: 'Password',
      passwordPlaceholder: 'At least 6 characters',
      langHint:
        'Used as your default language for the interface, report explanations, chat, and voice.',
      createAccount: 'Create Account',
      pleaseWait: 'Please wait...',
      authFailed: 'Authentication failed.',
    },

    // Dashboard Page
    dashboard: {
      greeting: (name) => `Good day, ${name}`,
      subtitle: (profileName) =>
        `Viewing records for ${profileName}. All personal identifiers are redacted before AI analysis.`,
      loadDemo: 'Load Demo Data',
      loadingDemo: 'Loading Demo...',
      demoLoaded: (profileName) =>
        `Loaded 2 sample lab reports (June & December 2026) for ${profileName}.`,
      demoError: 'Could not load demo reports.',
      bannerEyebrow: 'Patient Education Workspace',
      bannerHeading: 'Understand Your Health Reports with Confidence',
      bannerDesc:
        'Upload your medical reports and understand your laboratory results in simple English or Telugu.',
      uploadReportBtn: 'Upload a Report',
      viewPreviousBtn: 'View Previous Reports',
      activeProfileLabel: 'Active Profile',
      addProfileBtn: '+ Add Profile',
      profilePlaceholder: 'Amma, Nanna...',
      manageProfiles: 'Manage Profiles →',
      statTotalReports: 'Total Reports',
      statForProfile: (profileName) => `For ${profileName}`,
      statWithinRange: 'Parameters Within Range',
      statWithinRangeSub: 'Checked against lab ranges',
      statNeedsVerification: 'Needs Verification',
      statNeedsVerificationSub: 'Review or confirm manually',
      statThisMonth: 'Uploaded This Month',
      statThisMonthSub: 'Current calendar month',
      quickUploadTitle: 'Quick Report Upload',
      quickUploadDesc:
        'Digital PDFs, scanned PDFs, and JPG/PNG images (Groq Vision OCR).',
      dropClick: 'Click to upload or drag & drop',
      dropHint: 'PDF, JPG, JPEG, or PNG (up to 10 MB)',
      clickToChange: 'Click to change',
      analyzeBtn: 'Analyze Report',
      startingUpload: 'Starting upload...',
      uploadingPct: (pct) => `Uploading (${pct}%)...`,
      processingPii: 'Processing report & redacting PII...',
      uploadSuccess: 'Report analyzed successfully. Opening report details...',
      invalidFileType: 'Please select a PDF, JPG, JPEG, or PNG file.',
      selectFileFirst: 'Please choose a medical report file first.',
      apiUnreachable: 'Unable to reach the MedExplain API. Please retry.',
      uploadTimeout: 'Upload timed out while the server was busy. Please retry.',
      recentReportsTitle: 'Recent Reports',
      recentReportsSub: (profileName) => `Latest records for ${profileName}`,
      viewAll: 'View All →',
      loadingSaved: 'Loading saved reports...',
      emptyReportsTitle: 'No reports yet for this profile.',
      emptyReportsDesc:
        'Upload a report or click Load Demo Data to preview charts and summaries.',
      trendsPreviewTitle: 'Health Trends Preview',
      openBeforeAfter: 'Open Before vs. After Compare →',
      loadingChart: 'Loading trend chart...',
      doctorPrepPreview: (type, date) =>
        `Doctor Prep Preview (${type}${date ? ` · ${date}` : ''})`,
      openDoctorPrep: 'Open Doctor Prep →',
      deleteConfirmMsg: 'Delete this report?',
    },

    // My Reports Library Page
    reportsPage: {
      eyebrow: 'Medical Document Library',
      title: 'My Reports',
      subtitlePrefix: 'Search, filter, inspect, download, or delete reports for',
      uploadNewBtn: '+ Upload New Report',
      searchPlaceholder: 'Search report type or test name...',
      filterTypeLabel: 'Filter by report type',
      allTypes: 'All Report Types',
      filterDateLabel: 'Filter by date',
      filterProfileLabel: 'Filter by family profile',
      profileOption: (name) => `Profile: ${name}`,
      loadingDocs: 'Loading medical documents...',
      noMatchesTitle: 'No matching documents found.',
      noMatchesDesc:
        'Try clearing your search filters, uploading a report, or loading Demo Data from the Dashboard.',
      colDocument: 'Document',
      colProfile: 'Profile',
      colDate: 'Report Date / Uploaded',
      colStatus: 'Status',
      colParams: 'Parameters',
      colFlags: 'Flags',
      colActions: 'Actions',
      addedTime: (time) => `Added ${time}`,
      piiBadge: 'PII Redacted',
      pdfError: 'Could not download PDF.',
      deleteFailed: 'Could not delete report.',
    },

    // Report Detail Page
    reportNotFoundTitle: 'Report not found',
    reportNotFoundLoading: 'Loading report...',
    reportNotFoundDesc:
      'This report may have been cleared, deleted, or belongs to a different family profile.',
    reportNotFoundLoadingDesc: 'Fetching saved report details.',
    reportDetail: 'Report Detail',
    piiRedacted: 'PII Redacted',
    ocrExtracted: 'Groq Vision OCR',
    manuallyVerified: 'Verified',
    reportDate: 'Report Date',
    savedToHistory: 'Saved to history',
    tempSession: 'Temporary session view',
    downloadPdf: 'Download Summary PDF',
    generatingPdf: 'Generating PDF...',
    deleteReportBtn: 'Delete Report',
    deleteReportConfirm: 'Permanently delete this report and its search index?',
    extractionNoteTitle: 'Note on File Extraction',
    appointmentReady: 'Appointment Ready',
    doctorPrepTitle: 'Pre-Visit Doctor Prep Card',
    outOfRange: (count) => `${count} out-of-range`,
    noFlags: 'No High/Low flags',
    noHighLowText: 'No parameters were flagged as High or Low in this report.',
    historicalTrend: 'Historical Trend',
    doctorQuestionsTitle: 'Suggested Questions for Your Doctor',
    simpleSummary: 'Simple Summary',
    readAloud: 'Read Aloud',
    readMessageAloud: 'Read Aloud',
    stopReading: 'Stop',
    generatingAudio: 'Generating audio...',
    translating: 'Translating report...',
    translateWaitHint: 'Wait for translation to finish before playing audio.',
    testParameters: 'Test Parameters',
    clickGlossaryHint:
      'Click any test name to open a plain-language glossary card',
    editVerify: 'Edit / Verify',
    addRow: '+ Add Parameter',
    saveVerify: 'Save & Re-Verify',
    savingVerify: 'Saving...',
    noParamsYet:
      'No parameters were extracted automatically. You can add them manually using "Edit / Verify" or ask general questions in the assistant below.',
    colParam: 'Test Parameter',
    colValue: 'Value',
    colRange: 'Lab Range',
    colVisual: 'Visual Range',
    colStatus: 'Status',
    notStated: 'Not stated',
    paramNamePlaceholder: 'Test name (e.g. Hemoglobin)',
    paramValuePlaceholder: 'Value',
    paramUnitPlaceholder: 'Unit',
    paramRangePlaceholder: 'Lab range (13.0 - 17.0)',
    removeParamRow: 'Remove parameter row',
    closeGlossary: 'Close glossary card',
    glossaryTitle: 'Glossary Card',
    inSimpleTerms: 'In Simple Terms',
    glossaryTip: 'Glossary Tip',
    glossaryDisclaimer:
      'Educational note only — discuss this result with a qualified healthcare professional.',
    rxDecoderTitle: 'Prescription Shorthand Decoder',
    rxDecoderNote:
      'Educational reference only — never change dosing without consulting your doctor or pharmacist.',
    chatbotTitle: 'Ask MedExplain Assistant',
    chatbotSubtitle:
      'Answers grounded in MedlinePlus, NIH, WHO & your redacted report',
    faissActive: 'FAISS + trusted web sources active',
    glossaryFallbackActive: 'MedlinePlus / NIH / WHO glossary active',
    chatbotEmpty:
      'Ask a follow-up question about your report, or tap a starter prompt below.',
    chatbotPlaceholder: 'Type your question about this report...',
    translatingChat: 'Syncing chat language...',
    sourcesLabel: 'Sources',
    starterPrompts: [
      'What does Hemoglobin measure?',
      'Which values should I discuss with my doctor?',
      'What do OD, BD, PC, and HS mean?',
    ],
    transcribing: 'Transcribing voice...',
    thinking: 'Thinking...',
    send: 'Send',
    status: {
      Normal: 'Normal',
      High: 'High',
      Low: 'Low',
      'Needs Verification': 'Needs Verification',
    },

    // Trend Chart Component
    trendChart: {
      title: 'Compare Past Reports (Trends)',
      subtitle: 'Track numeric lab values across saved reports for this profile.',
      selectParam: 'Select parameter to compare',
      notePrefix: 'Note',
      loading: 'Loading trend chart...',
      noNumeric: (name) => `No numeric values available for ${name}.`,
      singlePoint: (name) =>
        `Upload another report containing ${name} to see a multi-point trend line.`,
      loadError: 'Could not load trend data.',
    },

    // Trends & Before vs After Page
    trendsPage: {
      eyebrow: 'Longitudinal Insights',
      title: 'Health Trends & Before vs. After Comparison',
      subtitlePrefix: 'Compare matching parameters across reports for',
      subtitleSuffix: 'Unit or reference-range differences are automatically flagged.',
      emptyTitle: 'No reports available to compare yet.',
      emptyDesc:
        'Upload reports or click Load Demo Data on the Dashboard to see trends and before-vs-after comparisons.',
      goDashboard: 'Go to Dashboard',
      beforeLabel: 'Before Report (Earlier)',
      afterLabel: 'After Report (Later)',
      noDate: 'No Date',
      noMatches:
        'No matching parameter names were found between the selected reports.',
      colParameter: 'Parameter',
      colBefore: (d) => `Before (${d})`,
      colAfter: (d) => `After (${d})`,
      earlier: 'Earlier',
      later: 'Later',
      colChange: 'Change & Note',
      noRange: 'No range',
      changeLabels: {
        needsClarification: 'Needs Clarification',
        movedIntoRange: 'Moved Into Range',
        needsDoctorReview: 'Needs Doctor Review',
        stable: 'Stable',
        up: (delta) => `Up (+${delta})`,
        down: (delta) => `Down (${delta})`,
      },
      changeNotes: {
        bothChanged: 'Units and lab ranges changed',
        unitChanged: 'Units differ across reports',
        rangeChanged: 'Lab range changed',
        improved: 'Improved into printed lab range',
        movedOut: 'Moved outside printed lab range',
        unchanged: 'Unchanged',
        stillInRange: 'Still within range',
        discussDoctor: 'Discuss with your doctor',
        nonNumeric: 'Non-numeric comparison',
      },
    },

    // Dedicated AI Assistant Page
    assistantPage: {
      eyebrow: 'Grounded in MedlinePlus, NIH & WHO',
      title: 'AI Health Assistant',
      profileLabel: 'Profile',
      languageLabel: 'Language',
      reportContextLabel: 'Report context',
      noReportOption: 'General Medical Knowledge (No Report)',
      emptyHint:
        'Ask about any lab parameter, prescription shorthand, or selected report. Casual phrasing and typos are handled naturally.',
      reachError: 'Could not reach assistant.',
      transcribeError: 'Failed to transcribe voice.',
    },

    // Doctor Prep Page
    doctorPrepPage: {
      eyebrow: 'Appointment Readiness',
      title: 'Doctor Visit Preparation',
      subtitlePrefix:
        'Review key out-of-range markers and bring calm, structured questions for',
      printView: 'Print View',
      downloadPdf: 'Download Prep PDF',
      generatingPdf: 'Generating PDF...',
      pdfError: 'Could not export Doctor Prep PDF.',
      emptyTitle: 'No reports available for preparation yet.',
      emptyDesc:
        'Upload a report or load Demo Data from the Dashboard first.',
      selectLabel: 'Report to prepare from:',
      customTitle: 'Your Own Questions & Clarifications',
      customDesc:
        'Add symptoms, medication timing questions, or notes to include in your printable summary / PDF export.',
      customPlaceholder: 'e.g., Should I take Iron before or after breakfast?',
      addQuestionBtn: '+ Add Question',
    },

    // Family Profiles Page
    familyPage: {
      eyebrow: 'Isolated Caregiver Records',
      title: 'Family Profiles',
      subtitle:
        'Switching profiles clears active report views and chat history so records are never mixed across family members.',
      activeBadge: 'Active',
      switchBtn: 'Switch to Profile',
      viewDocsBtn: 'View Documents',
      addTitle: 'Add Family Member',
      addDesc:
        'Each profile maintains its own separate reports, trends, and Doctor Prep notes.',
      nameLabel: 'Profile Name',
      namePlaceholder: 'e.g., Amma, Nanna, Arjun',
      relationLabel: 'Relationship',
      relations: {
        Mother: 'Mother',
        Father: 'Father',
        Spouse: 'Spouse',
        Child: 'Child',
        Grandparent: 'Grandparent',
        Family: 'Family',
      },
      createBtn: '+ Create Sub-Profile',
      creatingBtn: 'Adding...',
    },

    // Settings Page
    settingsPage: {
      eyebrow: 'Account & Privacy',
      title: 'Settings',
      subtitle:
        'Manage your account profile (email only — no phone number stored), preferred language, session persistence, and privacy controls.',
      accountTitle: 'Account Information',
      fullName: 'Full Name',
      emailReadonly: 'Email Address (Read-only)',
      preferredLanguage: 'Preferred Language',
      city: 'City',
      cityPlaceholder: 'e.g., Hyderabad',
      country: 'Country',
      countryPlaceholder: 'e.g., India',
      gender: 'Gender',
      genderSelect: 'Select',
      genderOptions: {
        Female: 'Female',
        Male: 'Male',
        Other: 'Other',
        'Prefer not to say': 'Prefer not to say',
      },
      dob: 'Date of Birth',
      phonePrivacyNote:
        'Privacy guarantee: MedExplain does not ask for or store phone numbers on your account profile.',
      sessionTitle: 'Session Preferences',
      rememberLabel: 'Remember login on this device',
      rememberDesc:
        'Keep your session preference saved on your account until you sign out.',
      saveBtn: 'Save Settings',
      savedSuccess: 'Account and privacy settings saved.',
      saveError: 'Could not save settings.',
      privacyTitle: 'Privacy & Data Controls',
      privacyBody:
        'Before any uploaded text or chat question is sent to Groq or traced in Langfuse, MedExplain automatically masks names, doctor names, emails, phone numbers, addresses, DOBs, Aadhaar-style IDs, and lab IDs.',
      deleteReportsTitle: 'Delete Saved Reports',
      deleteReportsDesc:
        'Permanently remove individual medical reports and evict their indexed search chunks from the current session.',
      manageReportsBtn: 'Manage in My Reports →',
      deleteProfilesTitle: 'Delete Family Sub-Profiles',
      deleteProfilesDesc:
        'Removing a family sub-profile deletes all saved reports linked to that profile (at least one profile must remain).',
      manageProfilesBtn: 'Manage in Family Profiles →',
    },
  },

  te: {
    brandName: 'MedExplain',
    brandTagline: 'రిపోర్ట్‌లను సులభంగా అర్థం చేసుకోండి',
    workspaceTagline: 'ఆరోగ్య డ్యాష్‌బోర్డ్',
    disclaimerBanner:
      'ఇది కేవలం విద్యా సమాచారం మాత్రమే — వైద్య నిర్ధారణ సాధనం కాదు. ఎల్లప్పుడూ అర్హత కలిగిన డాక్టర్‌ను సంప్రదించండి.',
    languageLabel: 'భాష',
    preferredLanguage: 'ఇష్టమైన భాష',
    loading: 'లోడ్ అవుతోంది...',
    save: 'సేవ్ చేయి',
    saving: 'సేవ్ అవుతోంది...',
    cancel: 'రద్దు చేయి',
    confirm: 'నిర్ధారించు',
    delete: 'తొలగించు',
    deleting: 'తొలగిస్తోంది...',
    remove: 'తీసివేయి',
    open: 'తెరవండి',
    viewDetails: 'వివరాలు చూడండి',
    pdf: 'PDF',
    pdfBusy: 'PDF...',
    logout: 'లాగ్ అవుట్',
    signIn: 'సైన్ ఇన్',
    register: 'రిజిస్టర్',
    getStarted: 'ప్రారంభించండి',
    getStartedFree: 'ఉచితంగా ప్రారంభించండి',
    openDashboard: 'డ్యాష్‌బోర్డ్ తెరవండి',
    backToDashboard: 'ఓవర్‌వ్యూకు తిరిగి వెళ్ళండి',
    activeProfilePrefix: 'ప్రస్తుత ప్రొఫైల్',
    profileSuffix: 'ప్రొఫైల్',
    dateLocale: 'te-IN',
    selfLabel: 'నేను (Self)',
    notSpecified: 'పేర్కొనబడలేదు',
    dateUnknown: 'తేదీ తెలియదు',
    parametersCount: (n) => `${n} పరీక్షలు`,
    flaggedCount: (n) => `${n} గమనించదగినవి`,
    allInRange: 'అన్నీ పరిధిలో',
    retryTranslation: 'మళ్ళీ అనువదించు',
    voiceNotSupported: 'ఈ బ్రౌజర్‌లో వాయిస్ రికార్డింగ్ అందుబాటులో లేదు.',
    micDenied: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది లేదా అందుబాటులో లేదు.',
    startRecording: 'వాయిస్ రికార్డింగ్ ప్రారంభించండి',
    stopRecording: 'రికార్డింగ్ ఆపండి',
    voiceHint: 'మాట్లాడి అడగండి (ఇంగ్లీష్ / తెలుగు)',

    processingStatus: {
      Verified: 'ధృవీకరించబడింది',
      'OCR Extracted': 'OCR ద్వారా సేకరించబడింది',
      Analyzed: 'విశ్లేషించబడింది',
    },

    nav: {
      home: 'హోమ్',
      dashboard: 'ఓవర్‌వ్యూ',
      reports: 'నా రిపోర్ట్‌లు',
      trends: 'ఆరోగ్య మార్పులు',
      assistant: 'AI ఆరోగ్య సహాయకుడు',
      doctorPrep: 'డాక్టర్ ప్రిపరేషన్',
      family: 'కుటుంబ ప్రొఫైల్స్',
      settings: 'సెట్టింగ్స్',
      accountSettings: 'ఖాతా & గోప్యత సెట్టింగ్స్',
      collapseSidebar: 'సైడ్‌బార్ చిన్నది చేయండి',
      expandSidebar: 'సైడ్‌బార్ విస్తరించండి',
      openMenu: 'మెనూ తెరవండి',
      closeMenu: 'మెనూ మూసివేయండి',
      openAccountMenu: 'ఖాతా మెనూ తెరవండి',
      signInSave: 'సైన్ ఇన్ / చరిత్ర సేవ్',
    },

    landing: {
      pill: 'నమ్మకమైన ఆరోగ్య విద్య · MedlinePlus / NIH / WHO ఆధారితం',
      heroTitleStart: 'మీ ల్యాబ్ రిపోర్ట్‌లను',
      heroTitleAccent: 'స్పష్టంగా మరియు ప్రశాంతంగా అర్థం చేసుకోండి.',
      heroDesc:
        'వైద్య PDFలలో క్లిష్టమైన పదాలు, యూనిట్లు మరియు మారుతున్న ల్యాబ్ పరిధులు ఉంటాయి. MedExplain మీ రిపోర్ట్‌లను సులభమైన ఇంగ్లీష్ మరియు తెలుగులో, నమ్మకమైన మూలాలతో మరియు గోప్యతా రక్షణతో వివరిస్తుంది.',
      sampleLabel: 'నమూనా వీక్షణ',
      sampleTitle: 'సంపూర్ణ రక్త పరీక్ష (CBC)',
      sampleRangeLabel: 'పరిధి',
      sampleSources: 'మూలాలు',
      sampleDoctorReady: 'డాక్టర్ ప్రిప్ సిద్ధం',
      whyEyebrow: 'రోగుల కోసం ప్రత్యేకంగా రూపొందించబడింది',
      whyTitle: 'MedExplain ఎందుకు?',
      whySubtitle:
        'సాధారణ AI సాధనాలు సున్నితమైన ల్యాబ్ రిపోర్ట్‌లు, ద్విభాషా కుటుంబాలు లేదా ఖచ్చితమైన పరిధి పరిశీలన కోసం రూపొందించబడలేదు.',
      colCapability: 'సదుపాయం',
      colMedexplain: 'MedExplain',
      colGeneric: 'సాధారణ AI సాధనాలు',
      comparisonRows: [
        {
          feature: 'AIకి పంపే ముందు వ్యక్తిగత వివరాల దాచివేత (PII Redact)',
          medexplain: 'స్వయంచాలకంగా నిర్మించబడింది',
          generic: 'మాన్యువల్‌గా తొలగించాలి',
        },
        {
          feature: 'నమ్మకమైన వైద్య మూలాలు (MedlinePlus / NIH / WHO)',
          medexplain: 'క్లిక్ చేయగల మూల బ్యాడ్జీలు',
          generic: 'ఆధారం లేని సమాధానాలు',
        },
        {
          feature: 'ల్యాబ్ పరిధి పరిశీలన & విజువల్ రేంజ్ బార్స్',
          medexplain: 'ఖచ్చితమైన తనిఖీ + బార్',
          generic: 'సాధారణ టెక్స్ట్ అంచనా మాత్రమే',
        },
        {
          feature: 'కుటుంబ సబ్-ప్రొఫైల్స్ & ముందు/తర్వాత పోలిక',
          medexplain: 'ప్రత్యేక ప్రొఫైల్స్ + ట్రెండ్స్',
          generic: 'అన్నీ ఒకే చాట్‌లో కలుస్తాయి',
        },
        {
          feature: 'డాక్టర్ విజిట్ ప్రిపరేషన్ కార్డ్ PDF',
          medexplain: 'ఒకే క్లిక్‌లో ప్రింటబుల్ PDF',
          generic: 'కాపీ-పేస్ట్ సాధారణ టెక్స్ట్',
        },
        {
          feature: 'ఇంగ్లీష్ & తెలుగు + వాయిస్ Q&A',
          medexplain: 'Whisper + బిగ్గరగా వినడం అంతర్నిర్మితం',
          generic: 'ప్రత్యేక రిపోర్ట్ UI లేదు',
        },
      ],
      problemEyebrow: 'సమస్య',
      problemTitle:
        'డాక్టర్ అపాయింట్‌మెంట్ కోసం వేచి ఉండగా మీ విలువల గురించి ఆందోళన అవసరం లేదు.',
      problemBodyStart:
        'రోగులు తరచుగా వైద్య సంక్షిప్త పదాలు,',
      problemBodyMid: 'లేదా',
      problemBodyEnd:
        'వంటి ప్రిస్క్రిప్షన్ కోడ్‌లు మరియు కేవలం ఇంగ్లీష్‌లో ఉన్న రిపోర్ట్‌లను పొందుతారు. MedExplain ప్రశాంతమైన, సురక్షితమైన విద్యా వివరాలతో ఆ అంతరాన్ని తగ్గిస్తుంది.',
      howEyebrow: 'ఎలా పనిచేస్తుంది',
      howTitle: 'క్లిష్టమైన ల్యాబ్ PDF నుండి 3 దశల్లో డాక్టర్-రెడీ సారాంశం',
      steps: [
        {
          step: '01',
          title: 'మీ రిపోర్ట్ అప్‌లోడ్ చేయండి',
          description:
            'డిజిటల్ PDF, స్కాన్ చేసిన PDF లేదా JPG/PNG ఫోటో అప్‌లోడ్ చేయండి (Groq Vision OCR). AI ప్రాసెసింగ్‌కు ముందు పేర్లు, ఫోన్ నంబర్లు, ఇమెయిల్స్ మరియు ల్యాబ్ IDలు దాచబడతాయి.',
        },
        {
          step: '02',
          title: 'స్పష్టమైన పరీక్షల తనిఖీ చూడండి',
          description:
            'విలువలను ముద్రించిన ల్యాబ్ పరిధులతో పోల్చి సాధారణం, ఎక్కువ, తక్కువ లేదా పరిశీలన అవసరం బ్యాడ్జీలతో చూపుతుంది.',
        },
        {
          step: '03',
          title: 'ప్రశ్నలు అడగండి & డాక్టర్ విజిట్‌కు సిద్ధం అవ్వండి',
          description:
            'MedlinePlus, NIH & WHO మూలాలతో ఇంగ్లీష్ లేదా తెలుగులో చాట్ చేయండి, పాత రిపోర్ట్‌లతో పోల్చండి మరియు PDF డౌన్‌లోడ్ చేయండి.',
        },
      ],
      featuresEyebrow: 'రోగులు & కుటుంబాల కోసం',
      featuresTitle:
        'ఆరోగ్య పరీక్షల ప్రతి దశకు ప్రశాంతమైన, క్రమబద్ధమైన సాధనాలు',
      features: [
        {
          title: 'నమ్మకమైన RAG మూలాలు (MedlinePlus, NIH, WHO)',
          description:
            'ప్రతి సమాధానం నమ్మకమైన ప్రజారోగ్య మూలాలను క్లిక్ చేయగల లింకులతో చూపుతుంది.',
        },
        {
          title: 'గోప్యతా-మొదటి PII ఆటో-రిడాక్ట్',
          description:
            'పేర్లు, డాక్టర్ పేర్లు, పుట్టిన తేదీ, ఇమెయిల్స్, ఫోన్ నంబర్లు, ఆధార్-శైలి IDలు మరియు చిరునామాలు AIకి పంపే ముందు దాచబడతాయి.',
        },
        {
          title: 'ఇంగ్లీష్ & తెలుగు + వాయిస్ సపోర్ట్',
          description:
            'మొత్తం యాప్, రిపోర్ట్ సారాంశాలు, వాయిస్ ఇన్‌పుట్ మరియు బిగ్గరగా వినడం ఇంగ్లీష్ మరియు తెలుగులో వెంటనే మారుతాయి.',
        },
        {
          title: 'ముందు vs. తర్వాత రిపోర్ట్ పోలిక',
          description:
            'రెండు రిపోర్ట్‌లను పక్కపక్కనే పోల్చి మెరుగుదలలు, స్థిర విలువలు మరియు యూనిట్/పరిధి మార్పులను చూడండి.',
        },
        {
          title: 'కుటుంబ సబ్-ప్రొఫైల్స్ (పూర్తి విభజన)',
          description:
            'Self, అమ్మ, నాన్న మరియు కుటుంబ సభ్యుల రికార్డులను వేర్వేరుగా ఉంచండి. ప్రొఫైల్ మారినప్పుడు పాత డేటా వెంటనే క్లియర్ అవుతుంది.',
        },
        {
          title: 'డాక్టర్ విజిట్ ప్రిపరేషన్ కార్డ్ PDF',
          description:
            'పరిధి బయట ఉన్న విలువలు, మార్పుల గమనికలు మరియు డాక్టర్‌ను అడగవలసిన ప్రశ్నలతో కూడిన PDF డౌన్‌లోడ్ చేయండి.',
        },
      ],
      ctaTitle: 'మీ ఆరోగ్య డ్యాష్‌బోర్డ్‌ను ఉపయోగించడానికి సిద్ధమా?',
      ctaDesc:
        'మీ కుటుంబ రిపోర్ట్‌లను నిర్వహించడానికి, మార్పులను పోల్చడానికి మరియు డాక్టర్ ప్రిప్ PDFలను డౌన్‌లోడ్ చేయడానికి సైన్ ఇన్ చేయండి.',
      createFreeAccount: 'ఉచిత ఖాతా తెరవండి',
      footer:
        'MedExplain ఒక విద్యా ఆరోగ్య సహాయ వేదిక — వైద్య నిర్ధారణ పరికరం కాదు. ఎల్లప్పుడూ అర్హత కలిగిన డాక్టర్‌ను సంప్రదించండి.',
    },

    auth: {
      eyebrow: 'MedExplain ఖాతా',
      leftTitle: 'మీ కుటుంబానికి సురక్షితమైన, క్రమబద్ధమైన ఆరోగ్య రికార్డులు.',
      leftDesc:
        'Self, అమ్మ, నాన్న కోసం వేర్వేరు ప్రొఫైల్స్ నిర్వహించండి, రిపోర్ట్‌లను పక్కపక్కనే పోల్చండి మరియు ప్రతి డాక్టర్ విజిట్‌కు సిద్ధం అవ్వండి.',
      leftBullet1: 'కేవలం ఇమెయిల్ ఖాతా (ఫోన్ నంబర్ సేవ్ చేయదు)',
      leftBullet2: 'AI ప్రాసెసింగ్‌కు ముందే వ్యక్తిగత వివరాలు దాచబడతాయి',
      leftBullet3: 'పూర్తి ఇంగ్లీష్ & తెలుగు సపోర్ట్',
      registerHeading: 'మీ ఖాతాను సృష్టించండి',
      loginHeading: 'మళ్ళీ స్వాగతం',
      registerSub: 'డిఫాల్ట్ "Self" ప్రొఫైల్ స్వయంచాలకంగా సృష్టించబడుతుంది.',
      loginSub: 'మీ సేవ్ చేసిన రిపోర్ట్‌లు మరియు కుటుంబ ప్రొఫైల్స్ చూడటానికి సైన్ ఇన్ చేయండి.',
      fullName: 'పూర్తి పేరు',
      namePlaceholder: 'ఉదా., ప్రియ శర్మ',
      email: 'ఇమెయిల్ చిరునామా',
      emailPlaceholder: 'you@example.com',
      password: 'పాస్‌వర్డ్',
      passwordPlaceholder: 'కనీసం 6 అక్షరాలు',
      langHint:
        'యాప్, రిపోర్ట్ వివరణలు, చాట్ మరియు వాయిస్ కోసం మీ డిఫాల్ట్ భాషగా ఉపయోగించబడుతుంది.',
      createAccount: 'ఖాతా సృష్టించండి',
      pleaseWait: 'దయచేసి వేచి ఉండండి...',
      authFailed: 'సైన్ ఇన్ విఫలమైంది.',
    },

    dashboard: {
      greeting: (name) => `శుభదినం, ${name}`,
      subtitle: (profileName) =>
        `${profileName} రికార్డులను చూస్తున్నారు. AI విశ్లేషణకు ముందు వ్యక్తిగత వివరాలన్నీ దాచబడతాయి.`,
      loadDemo: 'డెమో డేటా లోడ్ చేయండి',
      loadingDemo: 'లోడ్ అవుతోంది...',
      demoLoaded: (profileName) =>
        `${profileName} కోసం 2 నమూనా రిపోర్ట్‌లు (జూన్ & డిసెంబర్ 2026) లోడ్ చేయబడ్డాయి.`,
      demoError: 'డెమో రిపోర్ట్‌లను లోడ్ చేయలేకపోయాము.',
      bannerEyebrow: 'రోగి విద్యా వేదిక',
      bannerHeading: 'మీ ఆరోగ్య రిపోర్ట్‌లను నమ్మకంతో అర్థం చేసుకోండి',
      bannerDesc:
        'మీ వైద్య రిపోర్ట్‌లను అప్‌లోడ్ చేసి, మీ ల్యాబ్ ఫలితాలను సులభమైన ఇంగ్లీష్ లేదా తెలుగులో అర్థం చేసుకోండి.',
      uploadReportBtn: 'రిపోర్ట్ అప్‌లోడ్ చేయండి',
      viewPreviousBtn: 'మునుపటి రిపోర్ట్‌లు చూడండి',
      activeProfileLabel: 'ప్రస్తుత ప్రొఫైల్',
      addProfileBtn: '+ ప్రొఫైల్ జోడించు',
      profilePlaceholder: 'అమ్మ, నాన్న...',
      manageProfiles: 'ప్రొఫైల్స్ నిర్వహించండి →',
      statTotalReports: 'మొత్తం రిపోర్ట్‌లు',
      statForProfile: (profileName) => `${profileName} కోసం`,
      statWithinRange: 'పరిధిలో ఉన్న పరీక్షలు',
      statWithinRangeSub: 'ల్యాబ్ పరిధులతో తనిఖీ చేయబడ్డాయి',
      statNeedsVerification: 'పరిశీలన అవసరం',
      statNeedsVerificationSub: 'మాన్యువల్‌గా సరిచూడండి',
      statThisMonth: 'ఈ నెలలో అప్‌లోడ్ చేసినవి',
      statThisMonthSub: 'ప్రస్తుత క్యాలెండర్ నెల',
      quickUploadTitle: 'త్వరిత రిపోర్ట్ అప్‌లోడ్',
      quickUploadDesc:
        'డిజిటల్ PDFలు, స్కాన్ చేసిన PDFలు మరియు JPG/PNG ఫోటోలు (Groq Vision OCR).',
      dropClick: 'అప్‌లోడ్ చేయడానికి క్లిక్ చేయండి లేదా డ్రాగ్ చేయండి',
      dropHint: 'PDF, JPG, JPEG, లేదా PNG (10 MB వరకు)',
      clickToChange: 'మార్చడానికి క్లిక్ చేయండి',
      analyzeBtn: 'రిపోర్ట్ విశ్లేషించు',
      startingUpload: 'అప్‌లోడ్ ప్రారంభమవుతోంది...',
      uploadingPct: (pct) => `అప్‌లోడ్ అవుతోంది (${pct}%)...`,
      processingPii: 'రిపోర్ట్ ప్రాసెస్ అవుతోంది & వివరాలు దాచబడుతున్నాయి...',
      uploadSuccess: 'రిపోర్ట్ విశ్లేషించబడింది. వివరాలు తెరవబడుతున్నాయి...',
      invalidFileType: 'దయచేసి PDF, JPG, JPEG, లేదా PNG ఫైల్ ఎంచుకోండి.',
      selectFileFirst: 'దయచేసి ముందుగా వైద్య రిపోర్ట్ ఫైల్ ఎంచుకోండి.',
      apiUnreachable: 'MedExplain APIని చేరుకోలేకపోయాము. దయచేసి మళ్ళీ ప్రయత్నించండి.',
      uploadTimeout: 'సర్వర్ బిజీగా ఉంది, సమయం ముగిసింది. మళ్ళీ ప్రయత్నించండి.',
      recentReportsTitle: 'ఇటీవలి రిపోర్ట్‌లు',
      recentReportsSub: (profileName) => `${profileName} తాజా రికార్డులు`,
      viewAll: 'అన్నీ చూడండి →',
      loadingSaved: 'సేవ్ చేసిన రిపోర్ట్‌లు లోడ్ అవుతున్నాయి...',
      emptyReportsTitle: 'ఈ ప్రొఫైల్‌కు ఇంకా రిపోర్ట్‌లు లేవు.',
      emptyReportsDesc:
        'రిపోర్ట్ అప్‌లోడ్ చేయండి లేదా చార్ట్‌లను చూడటానికి డెమో డేటా లోడ్ చేయండి.',
      trendsPreviewTitle: 'ఆరోగ్య మార్పుల ముందస్తు వీక్షణ',
      openBeforeAfter: 'ముందు vs. తర్వాత పోలిక తెరవండి →',
      loadingChart: 'ట్రెండ్ చార్ట్ లోడ్ అవుతోంది...',
      doctorPrepPreview: (type, date) =>
        `డాక్టర్ ప్రిప్ వీక్షణ (${type}${date ? ` · ${date}` : ''})`,
      openDoctorPrep: 'డాక్టర్ ప్రిప్ తెరవండి →',
      deleteConfirmMsg: 'ఈ రిపోర్ట్‌ను తొలగించాలా?',
    },

    reportsPage: {
      eyebrow: 'వైద్య పత్రాల గ్రంథాలయం',
      title: 'నా రిపోర్ట్‌లు',
      subtitlePrefix: 'వీరి రిపోర్ట్‌లను వెతకండి, ఫిల్టర్ చేయండి, చూడండి లేదా తొలగించండి:',
      uploadNewBtn: '+ కొత్త రిపోర్ట్ అప్‌లోడ్',
      searchPlaceholder: 'రిపోర్ట్ రకం లేదా పరీక్ష పేరు వెతకండి...',
      filterTypeLabel: 'రిపోర్ట్ రకం ద్వారా ఫిల్టర్',
      allTypes: 'అన్ని రిపోర్ట్ రకాలు',
      filterDateLabel: 'తేదీ ద్వారా ఫిల్టర్',
      filterProfileLabel: 'కుటుంబ ప్రొఫైల్ ద్వారా ఫిల్టర్',
      profileOption: (name) => `ప్రొఫైల్: ${name}`,
      loadingDocs: 'వైద్య పత్రాలు లోడ్ అవుతున్నాయి...',
      noMatchesTitle: 'సరిపోయే రిపోర్ట్‌లు ఏవీ కనుగొనబడలేదు.',
      noMatchesDesc:
        'సెర్చ్ ఫిల్టర్లను తొలగించి చూడండి లేదా డ్యాష్‌బోర్డ్ నుండి కొత్త రిపోర్ట్ అప్‌లోడ్ చేయండి.',
      colDocument: 'రిపోర్ట్',
      colProfile: 'ప్రొఫైల్',
      colDate: 'తేదీ / అప్‌లోడ్ సమయం',
      colStatus: 'స్థితి',
      colParams: 'పరీక్షలు',
      colFlags: 'గమనికలు',
      colActions: 'చర్యలు',
      addedTime: (time) => `చేర్చబడిన సమయం ${time}`,
      piiBadge: 'వ్యక్తిగత వివరాలు దాచబడ్డాయి',
      pdfError: 'PDF డౌన్‌లోడ్ చేయలేకపోయాము.',
      deleteFailed: 'రిపోర్ట్ తొలగించలేకపోయాము.',
    },

    reportNotFoundTitle: 'రిపోర్ట్ కనుగొనబడలేదు',
    reportNotFoundLoading: 'రిపోర్ట్ లోడ్ అవుతోంది...',
    reportNotFoundDesc:
      'ఈ రిపోర్ట్ తొలగించబడి ఉండవచ్చు లేదా వేరే కుటుంబ ప్రొఫైల్‌కు చెందినది కావచ్చు.',
    reportNotFoundLoadingDesc: 'సేవ్ చేసిన రిపోర్ట్ వివరాలు తెస్తోంది.',
    reportDetail: 'రిపోర్ట్ వివరాలు',
    piiRedacted: 'వ్యక్తిగత వివరాలు దాచబడ్డాయి',
    ocrExtracted: 'Groq Vision OCR',
    manuallyVerified: 'ధృవీకరించబడింది',
    reportDate: 'రిపోర్ట్ తేదీ',
    savedToHistory: 'చరిత్రలో సేవ్ అయింది',
    tempSession: 'తాత్కాలిక వీక్షణ',
    downloadPdf: 'సారాంశం PDF డౌన్‌లోడ్',
    generatingPdf: 'PDF సిద్ధం అవుతోంది...',
    deleteReportBtn: 'రిపోర్ట్ తొలగించు',
    deleteReportConfirm: 'ఈ రిపోర్ట్‌ను శాశ్వతంగా తొలగించాలా?',
    extractionNoteTitle: 'ఫైల్ రీడింగ్ గమనిక',
    appointmentReady: 'డాక్టర్ అపాయింట్‌మెంట్ కోసం',
    doctorPrepTitle: 'డాక్టర్‌ను కలిసే ముందు ప్రిపరేషన్ కార్డ్',
    outOfRange: (count) => `${count} పరిధి బయట`,
    noFlags: 'సాధారణ పరిధిలో',
    noHighLowText: 'ఈ రిపోర్ట్‌లో ఏ విలువలూ ఎక్కువ లేదా తక్కువగా గుర్తించబడలేదు.',
    historicalTrend: 'మునుపటి రిపోర్ట్ మార్పు',
    doctorQuestionsTitle: 'డాక్టర్‌ను అడగవలసిన ప్రశ్నలు',
    simpleSummary: 'సరళమైన సారాంశం',
    readAloud: 'బిగ్గరగా వినండి (తెలుగు)',
    readMessageAloud: 'వినండి',
    stopReading: 'ఆపు',
    generatingAudio: 'ఆడియో సిద్ధం అవుతోంది...',
    translating: 'తెలుగులోకి అనువదిస్తోంది...',
    translateWaitHint: 'తెలుగు ఆడియో ప్లే చేసే ముందు అనువాదం పూర్తయ్యే వరకు వేచి ఉండండి.',
    testParameters: 'పరీక్షా వివరాలు',
    clickGlossaryHint: 'సరళమైన వివరణ కోసం ఏదైనా పరీక్ష పేరుపై క్లిక్ చేయండి',
    editVerify: 'సవరించు / ధృవీకరించు',
    addRow: '+ పరీక్ష జోడించు',
    saveVerify: 'సేవ్ చేసి ధృవీకరించు',
    savingVerify: 'సేవ్ అవుతోంది...',
    noParamsYet:
      'పరీక్షా విలువలు స్వయంచాలకంగా రాలేదు. "సవరించు / ధృవీకరించు" ద్వారా మాన్యువల్‌గా జోడించండి లేదా క్రింద చాట్‌బాట్‌లో ప్రశ్న అడగండి.',
    colParam: 'పరీక్ష పేరు',
    colValue: 'విలువ',
    colRange: 'ల్యాబ్ పరిధి',
    colVisual: 'రేంజ్ బార్',
    colStatus: 'స్థితి',
    notStated: 'పేర్కొనబడలేదు',
    paramNamePlaceholder: 'పరీక్ష పేరు (ఉదా. Hemoglobin)',
    paramValuePlaceholder: 'విలువ',
    paramUnitPlaceholder: 'యూనిట్',
    paramRangePlaceholder: 'ల్యాబ్ పరిధి (13.0 - 17.0)',
    removeParamRow: 'పరీక్ష వరుసను తీసివేయి',
    closeGlossary: 'పదకోశ కార్డ్ మూసివేయి',
    glossaryTitle: 'పదకోశ కార్డ్',
    inSimpleTerms: 'సరళంగా చెప్పాలంటే',
    glossaryTip: 'గుర్తుంచుకోవడానికి చిట్కా',
    glossaryDisclaimer:
      'ఇది కేవలం విద్యా సమాచారం మాత్రమే — దయచేసి అర్హత కలిగిన డాక్టర్‌తో చర్చించండి.',
    rxDecoderTitle: 'మందుల షార్ట్‌హ్యాండ్ వివరణ',
    rxDecoderNote:
      'కేవలం విద్యా సమాచారం — డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగకుండా డోస్ మార్చవద్దు.',
    chatbotTitle: 'MedExplain చాట్‌బాట్‌ను అడగండి',
    chatbotSubtitle: 'MedlinePlus, NIH, WHO మరియు మీ రిపోర్ట్ ఆధారంగా సమాధానాలు',
    faissActive: 'FAISS + నమ్మకమైన వైద్య మూలాలు సిద్ధంగా ఉన్నాయి',
    glossaryFallbackActive: 'MedlinePlus / NIH / WHO పదకోశం అందుబాటులో ఉంది',
    chatbotEmpty:
      'మీ రిపోర్ట్ గురించి ఏదైనా ప్రశ్న అడగండి లేదా క్రింది సూచనను ఎంచుకోండి.',
    chatbotPlaceholder: 'మీ ప్రశ్నను ఇక్కడ టైప్ చేయండి...',
    translatingChat: 'చాట్‌ను తెలుగులోకి అనువదిస్తోంది...',
    sourcesLabel: 'మూలాలు',
    starterPrompts: [
      'హీమోగ్లోబిన్ ఏమి కొలుస్తుంది?',
      'డాక్టర్‌తో ఏ విలువల గురించి చర్చించాలి?',
      'OD, BD, PC, HS అంటే ఏమిటి?',
    ],
    transcribing: 'వాయిస్ రాసుకుంటోంది...',
    thinking: 'సమాధానం సిద్ధం అవుతోంది...',
    send: 'పంపు',
    status: {
      Normal: 'సాధారణం',
      High: 'ఎక్కువ',
      Low: 'తక్కువ',
      'Needs Verification': 'పరిశీలన అవసరం',
    },

    trendChart: {
      title: 'పాత రిపోర్ట్‌ల పోలిక (ట్రెండ్స్)',
      subtitle: 'ఈ ప్రొఫైల్ కోసం సేవ్ చేసిన రిపోర్ట్‌లలో విలువల మార్పును చూడండి.',
      selectParam: 'పోల్చడానికి పరీక్షను ఎంచుకోండి',
      notePrefix: 'గమనిక',
      loading: 'ట్రెండ్ చార్ట్ లోడ్ అవుతోంది...',
      noNumeric: (name) => `${name} కోసం సంఖ్యా విలువలు లేవు.`,
      singlePoint: (name) =>
        `మార్పు రేఖను చూడటానికి ${name} ఉన్న మరో రిపోర్ట్‌ను అప్‌లోడ్ చేయండి.`,
      loadError: 'ట్రెండ్ డేటాను లోడ్ చేయలేకపోయాము.',
    },

    trendsPage: {
      eyebrow: 'దీర్ఘకాలిక విశ్లేషణ',
      title: 'ఆరోగ్య మార్పులు & ముందు vs. తర్వాత పోలిక',
      subtitlePrefix: 'వీరి రిపోర్ట్‌లలో సరిపోయే పరీక్షలను పోల్చండి:',
      subtitleSuffix: 'యూనిట్లు లేదా ల్యాబ్ పరిధి మారితే స్వయంచాలకంగా సూచిస్తుంది.',
      emptyTitle: 'పోల్చడానికి ఇంకా రిపోర్ట్‌లు లేవు.',
      emptyDesc:
        'మార్పులను చూడటానికి డ్యాష్‌బోర్డ్‌లో రిపోర్ట్‌లు అప్‌లోడ్ చేయండి లేదా డెమో డేటా లోడ్ చేయండి.',
      goDashboard: 'డ్యాష్‌బోర్డ్‌కు వెళ్ళండి',
      beforeLabel: 'ముందు రిపోర్ట్ (పాతది)',
      afterLabel: 'తర్వాత రిపోర్ట్ (కొత్తది)',
      noDate: 'తేదీ లేదు',
      noMatches:
        'ఎంచుకున్న రిపోర్ట్‌ల మధ్య సరిపోయే పరీక్ష పేర్లు ఏవీ లేవు.',
      colParameter: 'పరీక్ష',
      colBefore: (d) => `ముందు (${d})`,
      colAfter: (d) => `తర్వాత (${d})`,
      earlier: 'పాతది',
      later: 'కొత్తది',
      colChange: 'మార్పు & గమనిక',
      noRange: 'పరిధి లేదు',
      changeLabels: {
        needsClarification: 'స్పష్టత అవసరం',
        movedIntoRange: 'పరిధిలోకి వచ్చింది',
        needsDoctorReview: 'డాక్టర్ సమీక్ష అవసరం',
        stable: 'స్థిరంగా ఉంది',
        up: (delta) => `పెరిగింది (+${delta})`,
        down: (delta) => `తగ్గింది (${delta})`,
      },
      changeNotes: {
        bothChanged: 'యూనిట్లు మరియు ల్యాబ్ పరిధులు మారాయి',
        unitChanged: 'రిపోర్ట్‌లలో యూనిట్లు వేర్వేరుగా ఉన్నాయి',
        rangeChanged: 'ల్యాబ్ పరిధి మారింది',
        improved: 'ముద్రించిన ల్యాబ్ పరిధిలోకి వచ్చింది',
        movedOut: 'ల్యాబ్ పరిధి బయటకు వెళ్ళింది',
        unchanged: 'మార్పు లేదు',
        stillInRange: 'ఇంకా పరిధిలోనే ఉంది',
        discussDoctor: 'మీ డాక్టర్‌తో చర్చించండి',
        nonNumeric: 'సంఖ్యేతర పోలిక',
      },
    },

    assistantPage: {
      eyebrow: 'MedlinePlus, NIH & WHO ఆధారితం',
      title: 'AI ఆరోగ్య సహాయకుడు',
      profileLabel: 'ప్రొఫైల్',
      languageLabel: 'భాష',
      reportContextLabel: 'రిపోర్ట్ సందర్భం',
      noReportOption: 'సాధారణ వైద్య సమాచారం (రిపోర్ట్ లేదు)',
      emptyHint:
        'ఏదైనా ల్యాబ్ పరీక్ష, ప్రిస్క్రిప్షన్ షార్ట్‌హ్యాండ్ లేదా ఎంచుకున్న రిపోర్ట్ గురించి సులభంగా అడగండి.',
      reachError: 'సహాయకుడిని చేరుకోలేకపోయాము.',
      transcribeError: 'వాయిస్‌ను టెక్స్ట్‌గా మార్చలేకపోయాము.',
    },

    doctorPrepPage: {
      eyebrow: 'అపాయింట్‌మెంట్ సిద్ధత',
      title: 'డాక్టర్ విజిట్ ప్రిపరేషన్',
      subtitlePrefix:
        'పరిధి బయట ఉన్న విలువలను సమీక్షించి, వీరి కోసం డాక్టర్‌ను అడిగే ప్రశ్నలను సిద్ధం చేయండి:',
      printView: 'ప్రింట్ చేయండి',
      downloadPdf: 'ప్రిప్ PDF డౌన్‌లోడ్',
      generatingPdf: 'PDF సిద్ధం అవుతోంది...',
      pdfError: 'డాక్టర్ ప్రిప్ PDF తయారు చేయలేకపోయాము.',
      emptyTitle: 'ప్రిపరేషన్ కోసం ఇంకా రిపోర్ట్‌లు లేవు.',
      emptyDesc:
        'ముందుగా డ్యాష్‌బోర్డ్‌లో రిపోర్ట్ అప్‌లోడ్ చేయండి లేదా డెమో డేటా లోడ్ చేయండి.',
      selectLabel: 'ఏ రిపోర్ట్ నుండి సిద్ధం చేయాలి:',
      customTitle: 'మీ స్వంత ప్రశ్నలు & సందేహాలు',
      customDesc:
        'ప్రింట్/PDF సారాంశంలో చేర్చడానికి లక్షణాలు, మందుల సమయం లేదా గమనికలను ఇక్కడ జోడించండి.',
      customPlaceholder: 'ఉదా., ఐరన్ మాత్ర టిఫిన్ ముందు వేసుకోవాలా లేదా తర్వాత?',
      addQuestionBtn: '+ ప్రశ్న జోడించు',
    },

    familyPage: {
      eyebrow: 'వేర్వేరు కుటుంబ రికార్డులు',
      title: 'కుటుంబ ప్రొఫైల్స్',
      subtitle:
        'ప్రొఫైల్ మారినప్పుడు రిపోర్ట్‌లు మరియు చాట్ చరిత్ర క్లియర్ అవుతాయి, కాబట్టి కుటుంబ సభ్యుల డేటా ఎప్పటికీ కలవదు.',
      activeBadge: 'సక్రియం',
      switchBtn: 'ఈ ప్రొఫైల్‌కు మారండి',
      viewDocsBtn: 'రిపోర్ట్‌లు చూడండి',
      addTitle: 'కుటుంబ సభ్యుడిని జోడించు',
      addDesc:
        'ప్రతి ప్రొఫైల్‌కు ప్రత్యేక రిపోర్ట్‌లు, ట్రెండ్స్ మరియు డాక్టర్ ప్రిప్ నోట్స్ ఉంటాయి.',
      nameLabel: 'ప్రొఫైల్ పేరు',
      namePlaceholder: 'ఉదా., అమ్మ, నాన్న, అర్జున్',
      relationLabel: 'సంబంధం',
      relations: {
        Mother: 'తల్లి',
        Father: 'తండ్రి',
        Spouse: 'జీవిత భాగస్వామి',
        Child: 'పిల్లలు',
        Grandparent: 'తాతయ్య / నానమ్మ',
        Family: 'కుటుంబం',
      },
      createBtn: '+ సబ్-ప్రొఫైల్ సృష్టించు',
      creatingBtn: 'జోడిస్తోంది...',
    },

    settingsPage: {
      eyebrow: 'ఖాతా & గోప్యత',
      title: 'సెట్టింగ్స్',
      subtitle:
        'మీ ఖాతా వివరాలు (ఇమెయిల్ మాత్రమే — ఫోన్ నంబర్ సేవ్ చేయదు), ఇష్టమైన భాష, సెషన్ మరియు గోప్యతా నియంత్రణలను నిర్వహించండి.',
      accountTitle: 'ఖాతా వివరాలు',
      fullName: 'పూర్తి పేరు',
      emailReadonly: 'ఇమెయిల్ చిరునామా (మార్చలేరు)',
      preferredLanguage: 'ఇష్టమైన భాష',
      city: 'నగరం',
      cityPlaceholder: 'ఉదా., హైదరాబాద్',
      country: 'దేశం',
      countryPlaceholder: 'ఉదా., భారతదేశం',
      gender: 'లింగం',
      genderSelect: 'ఎంచుకోండి',
      genderOptions: {
        Female: 'స్త్రీ',
        Male: 'పురుషుడు',
        Other: 'ఇతరులు',
        'Prefer not to say': 'చెప్పడానికి ఇష్టపడను',
      },
      dob: 'పుట్టిన తేదీ',
      phonePrivacyNote:
        'గోప్యతా హామీ: MedExplain మీ ఖాతాలో ఫోన్ నంబర్లను అడగదు మరియు సేవ్ చేయదు.',
      sessionTitle: 'సెషన్ ప్రాధాన్యతలు',
      rememberLabel: 'ఈ పరికరంలో లాగిన్ గుర్తుంచుకోండి',
      rememberDesc:
        'మీరు లాగ్ అవుట్ చేసే వరకు మీ సెషన్ ప్రాధాన్యతను ఖాతాలో సేవ్ చేస్తుంది.',
      saveBtn: 'సెట్టింగ్స్ సేవ్ చేయి',
      savedSuccess: 'ఖాతా మరియు గోప్యతా సెట్టింగ్స్ సేవ్ చేయబడ్డాయి.',
      saveError: 'సెట్టింగ్స్ సేవ్ చేయలేకపోయాము.',
      privacyTitle: 'గోప్యత & డేటా నియంత్రణలు',
      privacyBody:
        'అప్‌లోడ్ చేసిన టెక్స్ట్ లేదా చాట్ ప్రశ్నను Groqకి పంపే ముందు, MedExplain పేర్లు, డాక్టర్ పేర్లు, ఇమెయిల్స్, ఫోన్ నంబర్లు, చిరునామాలు, పుట్టిన తేదీ, ఆధార్-శైలి IDలు మరియు ల్యాబ్ IDలను స్వయంచాలకంగా దాస్తుంది.',
      deleteReportsTitle: 'సేవ్ చేసిన రిపోర్ట్‌లను తొలగించండి',
      deleteReportsDesc:
        'వ్యక్తిగత వైద్య రిపోర్ట్‌లను శాశ్వతంగా తొలగించి, వాటి సెర్చ్ సూచికను కూడా తీసివేయండి.',
      manageReportsBtn: 'నా రిపోర్ట్‌లలో నిర్వహించండి →',
      deleteProfilesTitle: 'కుటుంబ సబ్-ప్రొఫైల్స్ తొలగించండి',
      deleteProfilesDesc:
        'కుటుంబ సబ్-ప్రొఫైల్‌ను తొలగిస్తే దానికి చెందిన అన్ని రిపోర్ట్‌లు తొలగించబడతాయి (కనీసం ఒక ప్రొఫైల్ ఉండాలి).',
      manageProfilesBtn: 'కుటుంబ ప్రొఫైల్స్‌లో నిర్వహించండి →',
    },
  },
}

export function getText(language) {
  return language === 'te' ? UI_TEXT.te : UI_TEXT.en
}
