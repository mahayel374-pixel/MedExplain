# MedExplain

**MedExplain** is a GenAI Medical Report Understanding and Patient Education System designed to help patients read, understand, and track their medical lab reports and prescriptions in clear, accessible language (English and Telugu, with voice support).

> **Medical Disclaimer:** MedExplain is an educational support system, not a diagnostic tool. It does not provide medical advice, diagnoses, or treatment recommendations. Always consult a qualified healthcare professional regarding any medical condition or report.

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
