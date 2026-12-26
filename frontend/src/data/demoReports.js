export const DEMO_REPORTS = [
  {
    report_id: 'demo-2026-06-15',
    report_type: 'CBC & Metabolic Panel (Demo)',
    report_date: '2026-06-15',
    parameters: [
      {
        test_name: 'Hemoglobin',
        value: '11.4',
        unit: 'g/dL',
        ref_range: '13.0 - 17.0',
        status: 'Low',
        simple_explanation:
          'Hemoglobin carries oxygen in red blood cells. This reading is below the lab range printed on the report.',
        glossary_tip:
          'Think of hemoglobin like tiny delivery trucks carrying oxygen to your organs.',
      },
      {
        test_name: 'Fasting Glucose',
        value: '108',
        unit: 'mg/dL',
        ref_range: '70 - 99',
        status: 'High',
        simple_explanation:
          'Fasting glucose measures blood sugar after 8–12 hours without food.',
        glossary_tip: 'It captures your baseline fuel gauge before breakfast.',
      },
      {
        test_name: 'LDL Cholesterol',
        value: '142',
        unit: 'mg/dL',
        ref_range: '< 100',
        status: 'High',
        simple_explanation:
          'LDL is commonly called "bad cholesterol" because higher amounts over time can contribute to buildup in blood vessels.',
        glossary_tip: 'Remember L for "Low is better".',
      },
      {
        test_name: 'TSH',
        value: '2.6',
        unit: 'uIU/mL',
        ref_range: '0.4 - 4.0',
        status: 'Normal',
        simple_explanation:
          'TSH signals your thyroid gland how much thyroid hormone to make.',
        glossary_tip: 'Think of TSH as the thermostat for your thyroid.',
      },
      {
        test_name: 'Vitamin D',
        value: '21',
        unit: 'ng/mL',
        ref_range: '30 - 100',
        status: 'Low',
        simple_explanation:
          'Vitamin D helps absorb calcium and supports bone, muscle, and immune health.',
        glossary_tip: 'Often called the sunshine vitamin.',
      },
    ],
    prescription_codes: [
      {
        code: 'OD',
        meaning_en: 'Once daily (every 24 hours)',
        meaning_te: 'రోజుకు ఒకసారి',
      },
      {
        code: 'PC',
        meaning_en: 'After meals (food)',
        meaning_te: 'భోజనం తర్వాత',
      },
      {
        code: 'HS',
        meaning_en: 'At bedtime (before sleep)',
        meaning_te: 'నిద్రించే ముందు',
      },
    ],
    summary: [
      'Hemoglobin (11.4 g/dL) and Vitamin D (21 ng/mL) are listed below their lab reference ranges.',
      'Fasting Glucose (108 mg/dL) and LDL Cholesterol (142 mg/dL) are above the printed reference ranges.',
      'TSH (2.6 uIU/mL) is within the listed lab range.',
      'Please consult a qualified healthcare professional to discuss these demo values.',
    ],
    source_type: 'pdf',
    pii_redacted: true,
    rag_indexed: false,
    saved: false,
  },
  {
    report_id: 'demo-2026-12-20',
    report_type: 'CBC & Metabolic Panel (Demo)',
    report_date: '2026-12-20',
    parameters: [
      {
        test_name: 'Hemoglobin',
        value: '13.6',
        unit: 'g/dL',
        ref_range: '13.0 - 17.0',
        status: 'Normal',
        simple_explanation:
          'Hemoglobin carries oxygen in red blood cells and is within the printed reference range.',
        glossary_tip:
          'Think of hemoglobin like tiny delivery trucks carrying oxygen to your organs.',
      },
      {
        test_name: 'Fasting Glucose',
        value: '94',
        unit: 'mg/dL',
        ref_range: '70 - 99',
        status: 'Normal',
        simple_explanation:
          'Fasting glucose measures blood sugar after 8–12 hours without food.',
        glossary_tip: 'It captures your baseline fuel gauge before breakfast.',
      },
      {
        test_name: 'LDL Cholesterol',
        value: '118',
        unit: 'mg/dL',
        ref_range: '< 100',
        status: 'High',
        simple_explanation:
          'LDL is lower than June but still slightly above the printed target (< 100 mg/dL).',
        glossary_tip: 'Remember L for "Low is better".',
      },
      {
        test_name: 'TSH',
        value: '2.4',
        unit: 'uIU/mL',
        ref_range: '0.4 - 4.0',
        status: 'Normal',
        simple_explanation:
          'TSH signals your thyroid gland how much thyroid hormone to make.',
        glossary_tip: 'Think of TSH as the thermostat for your thyroid.',
      },
      {
        test_name: 'Vitamin D',
        value: '34',
        unit: 'ng/mL',
        ref_range: '30 - 100',
        status: 'Normal',
        simple_explanation:
          'Vitamin D helps absorb calcium and supports bone, muscle, and immune health.',
        glossary_tip: 'Often called the sunshine vitamin.',
      },
    ],
    prescription_codes: [
      {
        code: 'OD',
        meaning_en: 'Once daily (every 24 hours)',
        meaning_te: 'రోజుకు ఒకసారి',
      },
      {
        code: 'PC',
        meaning_en: 'After meals (food)',
        meaning_te: 'భోజనం తర్వాత',
      },
    ],
    summary: [
      'Hemoglobin (13.6 g/dL), Fasting Glucose (94 mg/dL), TSH (2.4 uIU/mL), and Vitamin D (34 ng/mL) are within their printed lab ranges.',
      'LDL Cholesterol (118 mg/dL) improved from June (142 mg/dL) but remains above the printed lab target (< 100 mg/dL).',
      'Please consult a qualified healthcare professional to review your progress.',
    ],
    source_type: 'pdf',
    pii_redacted: true,
    rag_indexed: false,
    saved: false,
  },
]
