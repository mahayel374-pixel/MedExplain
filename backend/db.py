import base64
from datetime import datetime, timezone
import hashlib
import hmac
import json
import logging
import os
import time
import uuid
from typing import Any, Optional

logger = logging.getLogger("medexplain.db")

DEFAULT_DB_NAME = "medexplain"
DEFAULT_DEV_JWT_SECRET = "medexplain-dev-secret-change-in-production"
_PBKDF2_ITERATIONS = 120_000

_mongo_client: Any = None
_mongo_db: Any = None
_use_memory: Optional[bool] = None

_mem_users: dict[str, dict[str, Any]] = {}
_mem_profiles: dict[str, dict[str, Any]] = {}
_mem_reports: dict[str, dict[str, Any]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def _is_production() -> bool:
    env_val = os.getenv("ENV", "").strip().lower()
    render_flag = os.getenv("RENDER", "").strip().lower()
    return env_val in {"production", "prod"} or render_flag in {"true", "1"}


def _get_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET", "").strip()
    if secret:
        return secret
    if _is_production():
        raise RuntimeError(
            "JWT_SECRET environment variable must be set in production."
        )
    return DEFAULT_DEV_JWT_SECRET


def hash_password(password: str) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        _PBKDF2_ITERATIONS,
    )
    return f"{salt.hex()}:{digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored PBKDF2 salt:digest string."""
    if not stored_hash or ":" not in stored_hash:
        return False
    salt_hex, digest_hex = stored_hash.split(":", 1)
    try:
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except ValueError:
        return False
    actual = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        _PBKDF2_ITERATIONS,
    )
    return hmac.compare_digest(actual, expected)


def create_access_token(
    user_id: str,
    email: str,
    expires_in_seconds: int = 7 * 24 * 3600,
) -> str:
    """Create a compact HMAC-SHA256 signed JWT-style token."""
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "email": email,
        "iat": int(time.time()),
        "exp": int(time.time()) + expires_in_seconds,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Optional[dict[str, Any]]:
    """Verify signature and expiration of a signed token; return payload or None."""
    if not token:
        return None
    parts = token.strip().split(".")
    if len(parts) != 3:
        return None

    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(
        _get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256
    ).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(actual_sig, expected_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        return None

    if not isinstance(payload, dict):
        return None
    exp = payload.get("exp")
    if not isinstance(exp, (int, float)) or exp < time.time():
        return None
    if not payload.get("sub"):
        return None
    return payload


def _is_placeholder_uri(uri: str) -> bool:
    lowered = uri.strip().lower()
    return not lowered or "your_mongodb" in lowered or "example.com" in lowered


def _get_db() -> Optional[Any]:
    """Lazily connect to MongoDB Atlas, falling back to in-memory store if unconfigured."""
    global _mongo_client, _mongo_db, _use_memory

    if _use_memory is True:
        return None
    if _mongo_db is not None:
        return _mongo_db

    uri = os.getenv("MONGODB_URI", "").strip()
    if _is_placeholder_uri(uri):
        if _is_production():
            raise RuntimeError(
                "MONGODB_URI must be configured with a valid MongoDB Atlas URI in production."
            )
        logger.info("MONGODB_URI not configured; using in-memory store for local dev.")
        _use_memory = True
        return None

    try:
        from pymongo import MongoClient

        client = MongoClient(uri, serverSelectionTimeoutMS=3000)
        client.admin.command("ping")
        db_name = os.getenv("MONGODB_DB_NAME", DEFAULT_DB_NAME).strip() or DEFAULT_DB_NAME
        db = client[db_name]
        db["users"].create_index("email", unique=True)
        db["profiles"].create_index("user_id")
        db["reports"].create_index([("user_id", 1), ("profile_id", 1)])
        db["reports"].create_index("report_id", unique=True)
        _mongo_client = client
        _mongo_db = db
        _use_memory = False
        return db
    except Exception as exc:
        if _is_production():
            logger.error("MongoDB connection failed in production: %s", type(exc).__name__)
            raise RuntimeError(
                f"Failed to connect to MongoDB Atlas in production ({type(exc).__name__})."
            ) from exc
        logger.warning(
            "MongoDB connection failed (%s); falling back to in-memory store for local dev.",
            type(exc).__name__,
        )
        _use_memory = True
        return None


def storage_backend() -> str:
    """Return 'mongodb' or 'memory' depending on the active store."""
    return "mongodb" if _get_db() is not None else "memory"


def reset_store(force_memory: bool = False) -> None:
    """Reset in-memory state (used by unit tests)."""
    global _mongo_client, _mongo_db, _use_memory
    _mem_users.clear()
    _mem_profiles.clear()
    _mem_reports.clear()
    _mongo_client = None
    _mongo_db = None
    _use_memory = True if force_memory else None


def _public_user(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["id"]),
        "email": doc["email"],
        "name": doc["name"],
        "preferred_language": doc.get("preferred_language") or "en",
        "city": doc.get("city") or "",
        "country": doc.get("country") or "",
        "gender": doc.get("gender") or "",
        "dob": doc.get("dob") or "",
        "settings": doc.get("settings") or {},
        "created_at": doc["created_at"],
    }


def _strip_mongo_id(doc: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in doc.items() if k != "_id"}


def create_user(
    email: str,
    password: str,
    name: str,
    preferred_language: str = "en",
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Create a new user and a default 'Self' sub-profile (email only, no phone)."""
    norm_email = email.strip().lower()
    clean_name = name.strip()
    now = _now_iso()
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": norm_email,
        "name": clean_name,
        "password_hash": hash_password(password),
        "preferred_language": (preferred_language or "en").strip().lower() or "en",
        "city": "",
        "country": "",
        "gender": "",
        "dob": "",
        "settings": {},
        "created_at": now,
    }

    db = _get_db()
    if db is not None:
        if db["users"].find_one({"email": norm_email}):
            raise ValueError("An account with this email already exists.")
        db["users"].insert_one(dict(user_doc))
    else:
        if any(u["email"] == norm_email for u in _mem_users.values()):
            raise ValueError("An account with this email already exists.")
        _mem_users[user_id] = dict(user_doc)

    default_profile = create_profile(user_id=user_id, name="Self", relation="Self")
    return _public_user(user_doc), default_profile


def authenticate_user(email: str, password: str) -> Optional[dict[str, Any]]:
    """Return public user dict if credentials match, else None."""
    norm_email = email.strip().lower()
    db = _get_db()
    if db is not None:
        doc = db["users"].find_one({"email": norm_email})
    else:
        doc = next((u for u in _mem_users.values() if u["email"] == norm_email), None)

    if not doc or not verify_password(password, doc.get("password_hash", "")):
        return None
    return _public_user(doc)


def get_user_by_id(user_id: str) -> Optional[dict[str, Any]]:
    db = _get_db()
    if db is not None:
        doc = db["users"].find_one({"id": user_id})
    else:
        doc = _mem_users.get(user_id)
    return _public_user(doc) if doc else None


def update_user(user_id: str, updates: dict[str, Any]) -> Optional[dict[str, Any]]:
    """Update allowed user account/settings fields (never email password bypass or phone)."""
    allowed = {"name", "preferred_language", "city", "country", "gender", "dob", "settings"}
    clean_updates = {k: v for k, v in updates.items() if k in allowed}
    if not clean_updates:
        return get_user_by_id(user_id)

    db = _get_db()
    if db is not None:
        res = db["users"].update_one({"id": user_id}, {"$set": clean_updates})
        if res.matched_count == 0:
            return None
        doc = db["users"].find_one({"id": user_id})
        return _public_user(doc) if doc else None

    doc = _mem_users.get(user_id)
    if not doc:
        return None
    doc.update(clean_updates)
    return _public_user(doc)


def create_profile(user_id: str, name: str, relation: str = "Family") -> dict[str, Any]:
    profile_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "name": name.strip(),
        "relation": (relation or "Family").strip() or "Family",
        "created_at": _now_iso(),
    }
    db = _get_db()
    if db is not None:
        db["profiles"].insert_one(dict(profile_doc))
    else:
        _mem_profiles[profile_doc["id"]] = dict(profile_doc)
    return _strip_mongo_id(profile_doc)


def list_profiles(user_id: str) -> list[dict[str, Any]]:
    db = _get_db()
    if db is not None:
        docs = list(db["profiles"].find({"user_id": user_id}).sort("created_at", 1))
    else:
        docs = sorted(
            [p for p in _mem_profiles.values() if p["user_id"] == user_id],
            key=lambda p: p["created_at"],
        )
    return [_strip_mongo_id(doc) for doc in docs]


def get_profile_for_user(user_id: str, profile_id: str) -> Optional[dict[str, Any]]:
    db = _get_db()
    if db is not None:
        doc = db["profiles"].find_one({"id": profile_id, "user_id": user_id})
    else:
        doc = _mem_profiles.get(profile_id)
        if doc and doc["user_id"] != user_id:
            doc = None
    return _strip_mongo_id(doc) if doc else None


def delete_profile(user_id: str, profile_id: str) -> list[str]:
    """Delete a sub-profile and cascade-delete its reports; returns deleted report_ids."""
    profiles = list_profiles(user_id)
    if len(profiles) <= 1:
        raise ValueError("Cannot delete your only remaining profile.")
    if not any(p["id"] == profile_id for p in profiles):
        return []

    db = _get_db()
    deleted_report_ids: list[str] = []
    if db is not None:
        docs = list(db["reports"].find({"user_id": user_id, "profile_id": profile_id}, {"report_id": 1}))
        deleted_report_ids = [str(d["report_id"]) for d in docs if d.get("report_id")]
        db["reports"].delete_many({"user_id": user_id, "profile_id": profile_id})
        db["profiles"].delete_one({"id": profile_id, "user_id": user_id})
    else:
        to_remove = [
            rid
            for rid, r in _mem_reports.items()
            if r["user_id"] == user_id and r["profile_id"] == profile_id
        ]
        for rid in to_remove:
            deleted_report_ids.append(rid)
            del _mem_reports[rid]
        _mem_profiles.pop(profile_id, None)

    return deleted_report_ids


def save_report(user_id: str, profile_id: str, report_data: dict[str, Any]) -> dict[str, Any]:
    report_id = str(report_data.get("report_id") or uuid.uuid4())
    doc = {
        "id": report_id,
        "report_id": report_id,
        "user_id": user_id,
        "profile_id": profile_id,
        "report_type": report_data.get("report_type") or "General Lab Report",
        "report_date": report_data.get("report_date"),
        "parameters": report_data.get("parameters") or [],
        "prescription_codes": report_data.get("prescription_codes") or [],
        "summary": report_data.get("summary") or [],
        "extraction_note": report_data.get("extraction_note"),
        "source_type": report_data.get("source_type") or "pdf",
        "pii_redacted": True,
        "rag_indexed": bool(report_data.get("rag_indexed")),
        "created_at": _now_iso(),
    }
    db = _get_db()
    if db is not None:
        db["reports"].insert_one(dict(doc))
    else:
        _mem_reports[report_id] = dict(doc)
    return _strip_mongo_id(doc)


def list_reports(user_id: str, profile_id: Optional[str] = None) -> list[dict[str, Any]]:
    db = _get_db()
    if db is not None:
        query: dict[str, Any] = {"user_id": user_id}
        if profile_id:
            query["profile_id"] = profile_id
        docs = list(db["reports"].find(query).sort("created_at", -1))
    else:
        docs = [
            r
            for r in _mem_reports.values()
            if r["user_id"] == user_id and (not profile_id or r["profile_id"] == profile_id)
        ]
        docs.sort(key=lambda r: r["created_at"], reverse=True)
    return [_strip_mongo_id(doc) for doc in docs]


def get_report(user_id: str, report_id: str) -> Optional[dict[str, Any]]:
    db = _get_db()
    if db is not None:
        doc = db["reports"].find_one({"report_id": report_id, "user_id": user_id})
    else:
        doc = _mem_reports.get(report_id)
        if doc and doc["user_id"] != user_id:
            doc = None
    return _strip_mongo_id(doc) if doc else None


def get_report_owner(report_id: str) -> Optional[str]:
    """Return owning user_id for a saved report_id, or None if not persisted."""
    if not report_id:
        return None
    db = _get_db()
    if db is not None:
        doc = db["reports"].find_one({"report_id": report_id}, {"user_id": 1})
        return str(doc["user_id"]) if doc and doc.get("user_id") else None
    doc = _mem_reports.get(report_id)
    return str(doc["user_id"]) if doc and doc.get("user_id") else None


def update_report(
    user_id: str,
    report_id: str,
    updates: dict[str, Any],
) -> Optional[dict[str, Any]]:
    """Update editable fields of a saved report owned by user_id."""
    allowed = {"report_type", "report_date", "parameters", "summary", "manually_verified"}
    clean_updates = {k: v for k, v in updates.items() if k in allowed}
    clean_updates["updated_at"] = _now_iso()

    db = _get_db()
    if db is not None:
        res = db["reports"].update_one(
            {"report_id": report_id, "user_id": user_id},
            {"$set": clean_updates},
        )
        if res.matched_count == 0:
            return None
        doc = db["reports"].find_one({"report_id": report_id, "user_id": user_id})
        return _strip_mongo_id(doc) if doc else None

    doc = _mem_reports.get(report_id)
    if not doc or doc["user_id"] != user_id:
        return None
    doc.update(clean_updates)
    return _strip_mongo_id(doc)


def delete_report(user_id: str, report_id: str) -> bool:
    db = _get_db()
    if db is not None:
        res = db["reports"].delete_one({"report_id": report_id, "user_id": user_id})
        return res.deleted_count > 0
    doc = _mem_reports.get(report_id)
    if doc and doc["user_id"] == user_id:
        del _mem_reports[report_id]
        return True
    return False
