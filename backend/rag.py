import os
import re
from typing import Any, Optional

import numpy as np

DEFAULT_EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"

# Curated medical education knowledge base with authoritative public references
# (MedlinePlus / NLM, NIH Office of Dietary Supplements, WHO). Educational only.
MEDICAL_KNOWLEDGE_BASE: list[dict[str, str]] = [
    {
        "source": "MedlinePlus: Hemoglobin Test",
        "publisher": "MedlinePlus",
        "title": "Hemoglobin Test",
        "url": "https://medlineplus.gov/lab-tests/hemoglobin-test/",
        "text": "Hemoglobin (Hb) is an iron-rich protein inside red blood cells that carries oxygen from the lungs to the rest of the body and returns carbon dioxide to the lungs.",
    },
    {
        "source": "WHO: Anaemia Fact Sheet",
        "publisher": "WHO",
        "title": "Anaemia Fact Sheet",
        "url": "https://www.who.int/news-room/fact-sheets/detail/anaemia",
        "text": "Low hemoglobin or red blood cell counts reduce oxygen-carrying capacity. Nutritional factors such as iron, folate, or vitamin B12 intake commonly affect hemoglobin levels, which a doctor evaluates alongside symptoms.",
    },
    {
        "source": "MedlinePlus: Complete Blood Count (CBC) — WBC",
        "publisher": "MedlinePlus",
        "title": "Complete Blood Count (CBC)",
        "url": "https://medlineplus.gov/lab-tests/complete-blood-count-cbc/",
        "text": "WBC (White Blood Cell count / Total Leukocyte Count) measures immune cells that help the body defend against infections and inflammation.",
    },
    {
        "source": "MedlinePlus: Complete Blood Count (CBC) — Platelets",
        "publisher": "MedlinePlus",
        "title": "Complete Blood Count (CBC)",
        "url": "https://medlineplus.gov/lab-tests/complete-blood-count-cbc/",
        "text": "Platelets (Thrombocytes) are small blood cell fragments that help blood clot properly and slow bleeding after an injury.",
    },
    {
        "source": "MedlinePlus: Complete Blood Count (CBC) — RBC",
        "publisher": "MedlinePlus",
        "title": "Complete Blood Count (CBC)",
        "url": "https://medlineplus.gov/lab-tests/complete-blood-count-cbc/",
        "text": "RBC (Red Blood Cell count) measures the number of red blood cells carrying oxygen throughout the body. Reference ranges vary slightly by lab, age, and sex.",
    },
    {
        "source": "MedlinePlus: Blood Glucose Test (Fasting Glucose)",
        "publisher": "MedlinePlus",
        "title": "Blood Glucose Test",
        "url": "https://medlineplus.gov/lab-tests/blood-glucose-test/",
        "text": "Fasting Glucose (Fasting Blood Sugar / FBS) measures the amount of sugar in the blood after going without food for about 8 to 12 hours, reflecting baseline blood sugar regulation.",
    },
    {
        "source": "MedlinePlus: Hemoglobin A1C (HbA1c) Test",
        "publisher": "MedlinePlus",
        "title": "Hemoglobin A1C (HbA1c) Test",
        "url": "https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/",
        "text": "HbA1c (Glycated Hemoglobin) estimates average blood sugar levels over the past 2 to 3 months by measuring glucose attached to hemoglobin in red blood cells.",
    },
    {
        "source": "WHO: Diabetes Fact Sheet",
        "publisher": "WHO",
        "title": "Diabetes Fact Sheet",
        "url": "https://www.who.int/news-room/fact-sheets/detail/diabetes",
        "text": "Long-term blood glucose balance is supported by a balanced diet, regular physical activity, and routine medical checkups. Only a qualified clinician can diagnose diabetes.",
    },
    {
        "source": "MedlinePlus: Cholesterol Levels (Total Cholesterol)",
        "publisher": "MedlinePlus",
        "title": "Cholesterol Levels",
        "url": "https://medlineplus.gov/lab-tests/cholesterol-levels/",
        "text": "Total Cholesterol represents the combined amount of LDL, HDL, and a portion of triglycerides in the blood. Labs interpret it alongside the full lipid panel and personal history.",
    },
    {
        "source": "MedlinePlus: Cholesterol Levels (LDL)",
        "publisher": "MedlinePlus",
        "title": "Cholesterol Levels",
        "url": "https://medlineplus.gov/lab-tests/cholesterol-levels/",
        "text": "LDL (Low-Density Lipoprotein) is often called 'bad cholesterol' because higher amounts over time can contribute to fatty buildup in blood vessel walls.",
    },
    {
        "source": "MedlinePlus: Cholesterol Levels (HDL)",
        "publisher": "MedlinePlus",
        "title": "Cholesterol Levels",
        "url": "https://medlineplus.gov/lab-tests/cholesterol-levels/",
        "text": "HDL (High-Density Lipoprotein) is often called 'good cholesterol' because it helps carry extra cholesterol from the bloodstream back to the liver.",
    },
    {
        "source": "MedlinePlus: Cholesterol Levels (Triglycerides)",
        "publisher": "MedlinePlus",
        "title": "Cholesterol Levels",
        "url": "https://medlineplus.gov/lab-tests/cholesterol-levels/",
        "text": "Triglycerides are a type of fat stored in the blood for energy. Levels can rise after meals and are influenced by diet, activity, and overall metabolism.",
    },
    {
        "source": "WHO: Healthy Diet Fact Sheet",
        "publisher": "WHO",
        "title": "Healthy Diet Fact Sheet",
        "url": "https://www.who.int/news-room/fact-sheets/detail/healthy-diet",
        "text": "A healthy diet emphasizes fruits, vegetables, legumes, nuts, and whole grains while limiting free sugars, excess salt, and saturated fats to support heart and metabolic health.",
    },
    {
        "source": "MedlinePlus: TSH Test",
        "publisher": "MedlinePlus",
        "title": "TSH (Thyroid-Stimulating Hormone) Test",
        "url": "https://medlineplus.gov/lab-tests/tsh-thyroid-stimulating-hormone-test/",
        "text": "TSH (Thyroid-Stimulating Hormone) is produced by the pituitary gland to signal the thyroid gland how much thyroid hormone to make.",
    },
    {
        "source": "MedlinePlus: Triiodothyronine (T3) Tests",
        "publisher": "MedlinePlus",
        "title": "Triiodothyronine (T3) Tests",
        "url": "https://medlineplus.gov/lab-tests/triiodothyronine-t3-tests/",
        "text": "T3 (Triiodothyronine) is an active thyroid hormone that helps regulate metabolism, heart rate, temperature, and energy use.",
    },
    {
        "source": "MedlinePlus: Thyroxine (T4) Test",
        "publisher": "MedlinePlus",
        "title": "Thyroxine (T4) Test",
        "url": "https://medlineplus.gov/lab-tests/thyroxine-t4-test/",
        "text": "T4 (Thyroxine) is the main hormone produced by the thyroid gland. The body converts T4 into T3 as needed to regulate metabolism.",
    },
    {
        "source": "MedlinePlus: Creatinine Test",
        "publisher": "MedlinePlus",
        "title": "Creatinine Test",
        "url": "https://medlineplus.gov/lab-tests/creatinine-test/",
        "text": "Creatinine is a natural waste product from normal muscle activity that the kidneys filter out of the blood. Blood levels help doctors evaluate kidney filtration.",
    },
    {
        "source": "MedlinePlus: BUN / Urea Test",
        "publisher": "MedlinePlus",
        "title": "BUN (Blood Urea Nitrogen)",
        "url": "https://medlineplus.gov/lab-tests/bun-blood-urea-nitrogen/",
        "text": "Urea (Blood Urea Nitrogen / BUN) is a waste product formed when the body breaks down protein and is removed by the kidneys. Hydration and diet can influence it.",
    },
    {
        "source": "MedlinePlus: SGPT/ALT Blood Test",
        "publisher": "MedlinePlus",
        "title": "ALT Blood Test",
        "url": "https://medlineplus.gov/lab-tests/alt-blood-test/",
        "text": "SGPT / ALT (Alanine Aminotransferase) is an enzyme found primarily in the liver. Doctors review it with other liver markers to understand liver cell health.",
    },
    {
        "source": "MedlinePlus: SGOT/AST Test",
        "publisher": "MedlinePlus",
        "title": "AST Test",
        "url": "https://medlineplus.gov/lab-tests/ast-test/",
        "text": "SGOT / AST (Aspartate Aminotransferase) is an enzyme present in the liver as well as muscle and other tissues. It is typically interpreted alongside ALT and clinical context.",
    },
    {
        "source": "NIH ODS: Vitamin D",
        "publisher": "NIH",
        "title": "Vitamin D Consumer Fact Sheet",
        "url": "https://ods.od.nih.gov/factsheets/VitaminD-Consumer/",
        "text": "Vitamin D (25-hydroxyvitamin D) supports bone strength, calcium absorption, muscle function, and immune health. Sunlight exposure and diet affect its levels.",
    },
    {
        "source": "NIH ODS: Vitamin B12",
        "publisher": "NIH",
        "title": "Vitamin B12 Consumer Fact Sheet",
        "url": "https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/",
        "text": "Vitamin B12 helps keep nerve cells healthy and supports red blood cell formation and DNA production. It is commonly obtained from animal foods or fortified sources.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: OD",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "OD means 'once daily' (every 24 hours). Follow the exact timing prescribed by your doctor or pharmacist.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: BD",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "BD means 'twice daily' (two times a day). Always confirm spacing with your doctor or pharmacist.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: TID",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "TID means 'three times daily'. Never change dosing frequency without consulting your doctor.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: QID",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "QID means 'four times daily'. Ask your pharmacist for a simple schedule if needed.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: AC",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "AC stands for 'before meals' (ante cibum), meaning taken before eating food as directed by your prescriber.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: PC",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "PC stands for 'after meals' (post cibum), meaning taken after eating food as directed by your prescriber.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: HS",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "HS stands for 'at bedtime' (hora somni), meaning taken before going to sleep.",
    },
    {
        "source": "MedlinePlus Prescription Glossary: SOS",
        "publisher": "MedlinePlus",
        "title": "Understanding Prescriptions",
        "url": "https://medlineplus.gov/druginformation.html",
        "text": "SOS means 'as needed' (only if required), used for symptoms specified by your doctor.",
    },
]

_embedding_model: Any = None
_kb_index: Any = None
_report_stores: dict[str, dict[str, Any]] = {}


def should_skip_embeddings() -> bool:
    """Avoid loading PyTorch/SentenceTransformer/FAISS on 512 MB Render Free tier."""
    for env_key in ("RENDER", "LOW_MEMORY_MODE", "DISABLE_RAG_EMBEDDINGS"):
        if os.getenv(env_key, "").strip().lower() in {"1", "true", "yes"}:
            return True
    return False


def _get_faiss() -> Any:
    import faiss

    return faiss


def _get_embedding_model() -> Any:
    """Lazy-load SentenceTransformer using EMBEDDING_MODEL from environment."""
    global _embedding_model
    if _embedding_model is None:
        from sentence_transformers import SentenceTransformer

        model_name = (
            os.getenv("EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL).strip()
            or DEFAULT_EMBEDDING_MODEL
        )
        _embedding_model = SentenceTransformer(model_name)
    return _embedding_model


def _embed_texts(texts: list[str]) -> np.ndarray:
    """Compute L2-normalized float32 embeddings suitable for FAISS IndexFlatIP."""
    model = _get_embedding_model()
    raw = model.encode(texts, show_progress_bar=False)
    vectors = np.ascontiguousarray(np.asarray(raw, dtype=np.float32))
    if vectors.ndim == 1:
        vectors = vectors.reshape(1, -1)
    _get_faiss().normalize_L2(vectors)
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


def _ensure_kb_index() -> Any:
    global _kb_index
    if _kb_index is None:
        texts = [entry["text"] for entry in MEDICAL_KNOWLEDGE_BASE]
        vectors = _embed_texts(texts)
        index = _get_faiss().IndexFlatIP(vectors.shape[1])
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
    """Chunk and store PII-redacted report text; skip heavy embeddings on low-memory hosts."""
    if not report_id or not (redacted_text or "").strip():
        return 0

    chunks = chunk_text(redacted_text)
    if not chunks:
        return 0

    docs = [
        {
            "source": f"Uploaded Report (Section {idx + 1})",
            "publisher": "Uploaded Report",
            "title": f"Section {idx + 1}",
            "url": "",
            "text": chunk,
        }
        for idx, chunk in enumerate(chunks)
    ]

    if should_skip_embeddings():
        _report_stores[report_id] = {
            "index": None,
            "owner_id": owner_id,
            "docs": docs,
        }
        return len(chunks)

    vectors = _embed_texts(chunks)
    index = _get_faiss().IndexFlatIP(vectors.shape[1])
    index.add(vectors)

    _report_stores[report_id] = {
        "index": index,
        "owner_id": owner_id,
        "docs": docs,
    }
    return len(chunks)


def get_report_index_owner(report_id: str) -> Optional[str]:
    """Return the owner_id attached to an in-memory FAISS report index, if any."""
    store = _report_stores.get(report_id)
    if not store:
        return None
    owner = store.get("owner_id")
    return str(owner) if owner else None


def retrieve_glossary_fallback(
    query: str,
    top_k: int = 3,
    report_id: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Lightweight keyword fallback against the curated KB and stored report chunks."""
    tokens = {
        tok
        for tok in re.findall(r"[a-z0-9]+", (query or "").lower())
        if len(tok) >= 2
    }
    if not tokens or top_k <= 0:
        return []

    entries: list[dict[str, str]] = list(MEDICAL_KNOWLEDGE_BASE)
    if report_id and report_id in _report_stores:
        entries.extend(_report_stores[report_id].get("docs") or [])

    scored: list[dict[str, Any]] = []
    for entry in entries:
        haystack = f"{entry['source']} {entry['text']}".lower()
        hay_tokens = set(re.findall(r"[a-z0-9]+", haystack))
        overlap = len(tokens & hay_tokens)
        source_tokens = set(re.findall(r"[a-z0-9]+", entry["source"].lower()))
        source_hits = len(tokens & source_tokens)
        report_boost = 2.0 if entry.get("publisher") == "Uploaded Report" and overlap > 0 else 0.0
        total = overlap + source_hits * 2 + report_boost
        if total > 0:
            scored.append(
                {
                    "text": entry["text"],
                    "source": entry["source"],
                    "publisher": entry.get("publisher", "Medical Glossary"),
                    "title": entry.get("title", entry["source"]),
                    "url": entry.get("url", ""),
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

    if should_skip_embeddings():
        return retrieve_glossary_fallback(
            cleaned_query, top_k=top_k, report_id=report_id
        )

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
                        "publisher": entry["publisher"],
                        "title": entry["title"],
                        "url": entry["url"],
                        "score": float(score),
                    }
                )

    if report_id and report_id in _report_stores:
        store = _report_stores[report_id]
        rep_index: Any = store["index"]
        rep_docs: list[dict[str, str]] = store["docs"]
        if rep_index is None:
            candidates.extend(
                retrieve_glossary_fallback(
                    cleaned_query, top_k=top_k, report_id=report_id
                )
            )
        else:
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
                                "publisher": entry.get("publisher", "Uploaded Report"),
                                "title": entry.get("title", entry["source"]),
                                "url": entry.get("url", ""),
                                "score": float(score),
                            }
                        )

    candidates.sort(key=lambda item: item["score"], reverse=True)
    return candidates[:top_k]
