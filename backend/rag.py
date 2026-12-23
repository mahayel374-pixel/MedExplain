import os
import re
from typing import Any, Optional

import faiss
import numpy as np

DEFAULT_EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"

# Lightweight curated medical education knowledge base (educational only, non-diagnostic).
MEDICAL_KNOWLEDGE_BASE: list[dict[str, str]] = [
    {
        "source": "Medical Glossary: Hemoglobin",
        "text": "Hemoglobin (Hb) is an iron-rich protein inside red blood cells that carries oxygen from the lungs to the rest of the body and returns carbon dioxide to the lungs.",
    },
    {
        "source": "Medical Glossary: WBC",
        "text": "WBC (White Blood Cell count / Total Leukocyte Count) measures immune cells that help the body defend against infections and inflammation.",
    },
    {
        "source": "Medical Glossary: Platelets",
        "text": "Platelets (Thrombocytes) are small blood cell fragments that help blood clot properly and slow bleeding after an injury.",
    },
    {
        "source": "Medical Glossary: RBC",
        "text": "RBC (Red Blood Cell count) measures the number of red blood cells carrying oxygen throughout the body. Reference ranges vary slightly by lab, age, and sex.",
    },
    {
        "source": "Medical Glossary: Fasting Glucose",
        "text": "Fasting Glucose (Fasting Blood Sugar / FBS) measures the amount of sugar in the blood after going without food for about 8 to 12 hours, reflecting baseline blood sugar regulation.",
    },
    {
        "source": "Medical Glossary: HbA1c",
        "text": "HbA1c (Glycated Hemoglobin) estimates average blood sugar levels over the past 2 to 3 months by measuring glucose attached to hemoglobin in red blood cells.",
    },
    {
        "source": "Medical Glossary: Total Cholesterol",
        "text": "Total Cholesterol represents the combined amount of LDL, HDL, and a portion of triglycerides in the blood. Labs interpret it alongside the full lipid panel and personal history.",
    },
    {
        "source": "Medical Glossary: LDL",
        "text": "LDL (Low-Density Lipoprotein) is often called 'bad cholesterol' because higher amounts over time can contribute to fatty buildup in blood vessel walls.",
    },
    {
        "source": "Medical Glossary: HDL",
        "text": "HDL (High-Density Lipoprotein) is often called 'good cholesterol' because it helps carry extra cholesterol from the bloodstream back to the liver.",
    },
    {
        "source": "Medical Glossary: Triglycerides",
        "text": "Triglycerides are a type of fat stored in the blood for energy. Levels can rise after meals and are influenced by diet, activity, and overall metabolism.",
    },
    {
        "source": "Medical Glossary: TSH",
        "text": "TSH (Thyroid-Stimulating Hormone) is produced by the pituitary gland to signal the thyroid gland how much thyroid hormone to make.",
    },
    {
        "source": "Medical Glossary: T3",
        "text": "T3 (Triiodothyronine) is an active thyroid hormone that helps regulate metabolism, heart rate, temperature, and energy use.",
    },
    {
        "source": "Medical Glossary: T4",
        "text": "T4 (Thyroxine) is the main hormone produced by the thyroid gland. The body converts T4 into T3 as needed to regulate metabolism.",
    },
    {
        "source": "Medical Glossary: Creatinine",
        "text": "Creatinine is a natural waste product from normal muscle activity that the kidneys filter out of the blood. Blood levels help doctors evaluate kidney filtration.",
    },
    {
        "source": "Medical Glossary: Urea",
        "text": "Urea (Blood Urea Nitrogen / BUN) is a waste product formed when the body breaks down protein and is removed by the kidneys. Hydration and diet can influence it.",
    },
    {
        "source": "Medical Glossary: SGPT/ALT",
        "text": "SGPT / ALT (Alanine Aminotransferase) is an enzyme found primarily in the liver. Doctors review it with other liver markers to understand liver cell health.",
    },
    {
        "source": "Medical Glossary: SGOT/AST",
        "text": "SGOT / AST (Aspartate Aminotransferase) is an enzyme present in the liver as well as muscle and other tissues. It is typically interpreted alongside ALT and clinical context.",
    },
    {
        "source": "Medical Glossary: Vitamin D",
        "text": "Vitamin D (25-hydroxyvitamin D) supports bone strength, calcium absorption, muscle function, and immune health. Sunlight exposure and diet affect its levels.",
    },
    {
        "source": "Medical Glossary: Vitamin B12",
        "text": "Vitamin B12 helps keep nerve cells healthy and supports red blood cell formation and DNA production. It is commonly obtained from animal foods or fortified sources.",
    },
    {
        "source": "Prescription Glossary: OD",
        "text": "OD means 'once daily' (every 24 hours). Follow the exact timing prescribed by your doctor or pharmacist.",
    },
    {
        "source": "Prescription Glossary: BD",
        "text": "BD means 'twice daily' (two times a day). Always confirm spacing with your doctor or pharmacist.",
    },
    {
        "source": "Prescription Glossary: TID",
        "text": "TID means 'three times daily'. Never change dosing frequency without consulting your doctor.",
    },
    {
        "source": "Prescription Glossary: QID",
        "text": "QID means 'four times daily'. Ask your pharmacist for a simple schedule if needed.",
    },
    {
        "source": "Prescription Glossary: AC",
        "text": "AC stands for 'before meals' (ante cibum), meaning taken before eating food as directed by your prescriber.",
    },
    {
        "source": "Prescription Glossary: PC",
        "text": "PC stands for 'after meals' (post cibum), meaning taken after eating food as directed by your prescriber.",
    },
    {
        "source": "Prescription Glossary: HS",
        "text": "HS stands for 'at bedtime' (hora somni), meaning taken before going to sleep.",
    },
    {
        "source": "Prescription Glossary: SOS",
        "text": "SOS means 'as needed' (only if required), used for symptoms specified by your doctor.",
    },
]

_embedding_model: Any = None
_kb_index: Optional[faiss.IndexFlatIP] = None
_report_stores: dict[str, dict[str, Any]] = {}


def _get_embedding_model() -> Any:
    """Lazy-load SentenceTransformer using EMBEDDING_MODEL from environment."""
    global _embedding_model
    if _embedding_model is None:
        from sentence_transformers import SentenceTransformer

        model_name = os.getenv("EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL).strip() or DEFAULT_EMBEDDING_MODEL
        _embedding_model = SentenceTransformer(model_name)
    return _embedding_model


def _embed_texts(texts: list[str]) -> np.ndarray:
    """Compute L2-normalized float32 embeddings suitable for FAISS IndexFlatIP."""
    model = _get_embedding_model()
    raw = model.encode(texts, show_progress_bar=False)
    vectors = np.ascontiguousarray(np.asarray(raw, dtype=np.float32))
    if vectors.ndim == 1:
        vectors = vectors.reshape(1, -1)
    faiss.normalize_L2(vectors)
    return vectors


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 80) -> list[str]:
    """Split text into overlapping chunks preserving readability."""
    cleaned = (text or "").strip()
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    step = max(chunk_size - overlap, 1)
    while start < len(cleaned):
        end = start + chunk_size
        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(cleaned):
            break
        start += step
    return chunks


def _ensure_kb_index() -> faiss.IndexFlatIP:
    global _kb_index
    if _kb_index is None:
        texts = [entry["text"] for entry in MEDICAL_KNOWLEDGE_BASE]
        vectors = _embed_texts(texts)
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)
        _kb_index = index
    return _kb_index


def reset_stores() -> None:
    """Clear cached FAISS indexes (useful for unit tests)."""
    global _embedding_model, _kb_index
    _embedding_model = None
    _kb_index = None
    _report_stores.clear()


def index_report(
    report_id: str,
    redacted_text: str,
    owner_id: Optional[str] = None,
) -> int:
    """Chunk and index PII-redacted report text in an in-memory FAISS IndexFlatIP store."""
    if not report_id or not (redacted_text or "").strip():
        return 0

    chunks = chunk_text(redacted_text)
    if not chunks:
        return 0

    vectors = _embed_texts(chunks)
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)

    _report_stores[report_id] = {
        "index": index,
        "owner_id": owner_id,
        "docs": [
            {"source": f"Uploaded Report (Section {idx + 1})", "text": chunk}
            for idx, chunk in enumerate(chunks)
        ],
    }
    return len(chunks)


def get_report_index_owner(report_id: str) -> Optional[str]:
    """Return the owner_id attached to an in-memory FAISS report index, if any."""
    store = _report_stores.get(report_id)
    if not store:
        return None
    owner = store.get("owner_id")
    return str(owner) if owner else None


def retrieve_glossary_fallback(query: str, top_k: int = 3) -> list[dict[str, Any]]:
    """Lightweight keyword fallback against the curated KB when embeddings are unavailable."""
    tokens = {
        tok
        for tok in re.findall(r"[a-z0-9]+", (query or "").lower())
        if len(tok) >= 2
    }
    if not tokens or top_k <= 0:
        return []

    scored: list[dict[str, Any]] = []
    for entry in MEDICAL_KNOWLEDGE_BASE:
        haystack = f"{entry['source']} {entry['text']}".lower()
        hay_tokens = set(re.findall(r"[a-z0-9]+", haystack))
        overlap = len(tokens & hay_tokens)
        # Small boost when a term appears directly inside the source label
        source_tokens = set(re.findall(r"[a-z0-9]+", entry["source"].lower()))
        source_hits = len(tokens & source_tokens)
        total = overlap + source_hits * 2
        if total > 0:
            scored.append(
                {
                    "text": entry["text"],
                    "source": entry["source"],
                    "score": float(total),
                }
            )

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:top_k]


def remove_report_index(report_id: str) -> bool:
    """Evict a report's FAISS index from memory (called on report deletion)."""
    if report_id in _report_stores:
        del _report_stores[report_id]
        return True
    return False


def retrieve_context(
    query: str,
    report_id: Optional[str] = None,
    top_k: int = 3,
) -> list[dict[str, Any]]:
    """Retrieve the top-k matching chunks from both the curated KB and uploaded report."""
    cleaned_query = (query or "").strip()
    if not cleaned_query or top_k <= 0:
        return []

    query_vec = _embed_texts([cleaned_query])
    candidates: list[dict[str, Any]] = []

    kb_index = _ensure_kb_index()
    kb_k = min(top_k, kb_index.ntotal)
    if kb_k > 0:
        scores, indices = kb_index.search(query_vec, kb_k)
        for score, idx in zip(scores[0], indices[0]):
            if 0 <= idx < len(MEDICAL_KNOWLEDGE_BASE):
                entry = MEDICAL_KNOWLEDGE_BASE[idx]
                candidates.append(
                    {
                        "text": entry["text"],
                        "source": entry["source"],
                        "score": float(score),
                    }
                )

    if report_id and report_id in _report_stores:
        store = _report_stores[report_id]
        rep_index: faiss.IndexFlatIP = store["index"]
        rep_docs: list[dict[str, str]] = store["docs"]
        rep_k = min(top_k, rep_index.ntotal)
        if rep_k > 0:
            scores, indices = rep_index.search(query_vec, rep_k)
            for score, idx in zip(scores[0], indices[0]):
                if 0 <= idx < len(rep_docs):
                    entry = rep_docs[idx]
                    candidates.append(
                        {
                            "text": entry["text"],
                            "source": entry["source"],
                            "score": float(score),
                        }
                    )

    candidates.sort(key=lambda item: item["score"], reverse=True)
    return candidates[:top_k]
