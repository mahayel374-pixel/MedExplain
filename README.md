# MedExplain

**MedExplain** is a GenAI Medical Report Understanding and Patient Education System designed to help patients read, understand, and track their medical lab reports and prescriptions in clear, accessible language (English and Telugu, with voice support).

> **Medical Disclaimer:** MedExplain is an educational support system, not a diagnostic tool. It does not provide medical advice, diagnoses, or treatment recommendations. Always consult a qualified healthcare professional regarding any medical condition or report.

## Live Demo & Quick Access

Try the deployed MedExplain web application here:

- **Live Application:** [https://med-explain-rho.vercel.app/](https://med-explain-rho.vercel.app/)
- **Dashboard:** [https://med-explain-rho.vercel.app/dashboard](https://med-explain-rho.vercel.app/dashboard)

![MedExplain QR Code](./screenshots/qr-code.png)

Scan the QR code above using a smartphone camera to open the live MedExplain web application directly on your device.

## Application Screenshots

1. **Landing Page**

   ![Landing Page](./screenshots/Landing_Page.png)

   Public entry page introducing MedExplain's AI-powered medical report explanation workflow, core features, and quick calls to action for signing in or creating an account.

2. **Login Page**

   ![Login Page](./screenshots/Login_Page.png)

   Authentication screen for returning users to securely sign in and access their personal health dashboard, saved reports, and family profiles.

3. **Register Page**

   ![Register Page](./screenshots/Register_Page.png)

   New user registration screen for creating a MedExplain account to upload, analyze, and track medical diagnostic reports.

4. **Dashboard Overview**

   ![Dashboard Overview](./screenshots/Dashboard_Overview.png)

   Main user workspace summarizing key health activity, quick actions for uploading new reports, and navigation across reports, trends, family profiles, and the AI Health Assistant.

5. **Dashboard Recent Reports**

   ![Dashboard Recent Reports](./screenshots/Dashboard_Recent_Reports.png)

   Recent activity view inside the dashboard showing the latest uploaded medical reports with quick access to detailed summaries and analysis.

6. **My Reports**

   ![My Reports](./screenshots/My_Reports.png)

   Central report library listing all uploaded medical and diagnostic reports with status and navigation to open individual report breakdowns.

7. **Report Details**

   ![Report Details](./screenshots/Report_Details.png)

   Detailed breakdown view for a selected medical report, displaying extracted text, structured findings, and simplified plain-language explanations.

8. **Parameter Analysis**

   ![Parameter Analysis](./screenshots/Parameter_Analysis.png)

   Parameter-level breakdown highlighting individual lab values alongside reference ranges and clear explanations of what each metric indicates.

9. **Health Trends**

   ![Health Trends](./screenshots/Health_Trends.png)

   Historical tracking view that visualizes changes in health parameters across multiple uploaded reports over time.

10. **AI Health Assistant**

    ![AI Health Assistant](./screenshots/AI_Health_Assistant.png)

    Interactive RAG-powered chat assistant where users can ask follow-up questions about their medical reports and receive grounded, plain-language answers.

11. **Doctor Prep Card**

    ![Doctor Prep Card](./screenshots/Doctor_Prep_Card.png)

    Concise summary card generated from report findings to help users prepare key questions and talking points ahead of a doctor's visit.

12. **Family Profiles**

    ![Family Profiles](./screenshots/Family_Profiles.png)

    Profile management view allowing users to organize and track medical reports separately for multiple family members under one account.

13. **Telugu Explanation**

    ![Telugu Explanation](./screenshots/Telugu_Explanation.png)

    Multilingual accessibility feature presenting simplified medical report explanations in Telugu so patients and families can understand results in their preferred language.

14. **Voice Feature**

    ![Voice Feature](./screenshots/Voice_Feature.png)

    Voice-enabled interaction and audio playback view designed to make medical report explanations easier to listen to and navigate.

15. **Settings Page**

    ![Settings Page](./screenshots/Settings_Page.png)

    User settings and preferences panel for managing account details, language preferences, and application configuration.

## Grafana Cloud Monitoring Dashboard

![Grafana Cloud Monitoring Dashboard](./screenshots/grafana-dashboard.png)

Live 7-panel MedExplain Monitoring dashboard in Grafana Cloud (15-minute default time range) scraping Prometheus metrics from the Render FastAPI backend.

1. **API Requests (Questions)** — total questions processed.
2. **Response Time (p95 seconds)** — 95th-percentile API latency in seconds.
3. **Error Rate (%)** — live percentage gauge of 4xx/5xx responses.
4. **CPU Usage (%)** — backend CPU utilization.
5. **Memory Usage (MB)** — resident memory usage on Render.
6. **RAG Performance (avg retrieval time)** — average RAG retrieval latency.
7. **LLM API Token Usage** — prompt vs completion token counts.

## Core Modules

1. **Upload & OCR Processing** — Upload PDF or image medical reports and extract structured text using PyMuPDF and OCR pipelines.
2. **Parameter Analysis** — Detect lab parameters, units, and reference ranges to flag low, normal, and high values.
3. **GenAI Explanation** — Generate plain-language, patient-friendly explanations of report findings powered by Groq LLMs.
4. **RAG Chatbot** — Ask follow-up questions grounded in the uploaded report and curated medical reference knowledge using FAISS vector search.
5. **Multilingual English/Telugu + Voice** — Translate explanations between English and Telugu, with speech-to-text (Whisper) and text-to-speech (gTTS).
6. **Historical Comparison** — Track lab value trends and compare changes across multiple uploaded reports over time.
7. **PDF Summary Export** — Generate downloadable patient-friendly PDF summaries using ReportLab.
8. **Patient Profile & History** — Persist user profiles, report history, and conversations securely in MongoDB Atlas.

## Additional Features

- **PII Auto-Redact** — Automatically detect and mask personally identifiable information before processing or sharing.
- **Prescription Shorthand Decoder** — Expand common medical abbreviations and dosing shorthand into plain language.
- **Click-to-Explain Glossary Cards** — Interactive definitions for medical terms directly inside report explanations.
- **Pre-Visit Doctor Prep Card** — Summarize key findings and suggested questions to bring to an appointment.
- **Family Sub-Profiles** — Organize and compare medical reports separately for family members under one account.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React + Vite + Tailwind CSS |
| Backend | Python + FastAPI |
| Vector Search & Embeddings | FAISS + `sentence-transformers/all-MiniLM-L6-v2` |
| LLM & Speech | Groq Cloud API (`openai/gpt-oss-20b`, `whisper-large-v3-turbo`) |
| Database | MongoDB Atlas |
| Observability & LLM Tracing | Langfuse, Prometheus + Grafana |
| Deployment | Vercel (frontend) + Render (backend) |

## Repository Structure

```text
MedExplain/
├── backend/
│   ├── .env.example
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── .gitignore
└── README.md
```

## Local Setup (Windows)

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm
- Git

### 1. Backend Setup

Open PowerShell in the project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Update `backend/.env` with your local API keys and configuration (never commit `.env`), then start the API server:

```powershell
uvicorn main:app --reload --port 8000
```

- Health check: `http://localhost:8000/health`
- Interactive API docs: `http://localhost:8000/docs`
- Prometheus metrics: `http://localhost:8000/metrics`

### 2. Frontend Setup

Open a second PowerShell terminal in the project root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

The app will be available at `http://localhost:5173`.

## Git Branching Workflow

- `main` — stable, deployable branch.
- Create feature branches from `main` using descriptive names:
  - `feat/<feature-name>` (e.g., `feat/upload-ocr`)
  - `fix/<issue-name>` (e.g., `fix/cors-headers`)
  - `docs/<topic>` (e.g., `docs/api-guide`)

Example:

```powershell
git checkout main
git pull origin main
git checkout -b feat/upload-ocr
# make changes and test locally
git add .
git commit -m "Add PDF upload and text extraction"
git push -u origin feat/upload-ocr
```

Open a Pull Request on GitHub to review and merge back into `main`.
