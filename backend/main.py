import os
from dotenv import load_dotenv
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator
from pydantic import BaseModel

load_dotenv()

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

app = FastAPI(title="MedExplain API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Instrumentator().instrument(app).expose(app, endpoint="/metrics")


class ChatRequest(BaseModel):
    message: str
    language: str = "en"


class SpeakRequest(BaseModel):
    text: str
    language: str = "en"


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/upload")
async def upload_report(file: UploadFile = File(...)):
    return {
        "status": "placeholder",
        "endpoint": "/upload",
        "filename": file.filename,
        "message": "Report upload and OCR processing are not implemented yet.",
    }


@app.post("/chat")
def chat(request: ChatRequest):
    return {
        "status": "placeholder",
        "endpoint": "/chat",
        "language": request.language,
        "message": "RAG chatbot endpoint is not implemented yet.",
    }


@app.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    return {
        "status": "placeholder",
        "endpoint": "/transcribe",
        "filename": file.filename,
        "message": "Whisper audio transcription endpoint is not implemented yet.",
    }


@app.post("/speak")
def speak(request: SpeakRequest):
    return {
        "status": "placeholder",
        "endpoint": "/speak",
        "language": request.language,
        "message": "Text-to-speech synthesis endpoint is not implemented yet.",
    }
