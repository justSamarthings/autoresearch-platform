from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.models import Checkpoint

REPO_ROOT = Path(__file__).resolve().parents[3]
_SAFE_NAME = re.compile(r"[^A-Za-z0-9._-]+")


def storage_dir() -> Path:
    settings = get_settings()
    raw = Path(settings.checkpoint_storage_dir)
    path = raw if raw.is_absolute() else (REPO_ROOT / raw)
    path.mkdir(parents=True, exist_ok=True)
    return path.resolve()


def resolve_checkpoint_file(stored_path: str) -> Path | None:
    """Return an existing file path for a checkpoint reference, if reachable."""
    name = Path(stored_path).name
    candidates = [
        Path(stored_path),
        REPO_ROOT / stored_path,
        storage_dir() / name,
        REPO_ROOT / "training" / "artifacts" / "checkpoints" / name,
        REPO_ROOT / "training" / stored_path,
    ]

    seen: set[str] = set()
    for path in candidates:
        key = str(path)
        if key in seen:
            continue
        seen.add(key)
        try:
            if path.is_file():
                return path.resolve()
        except OSError:
            continue
    return None


def file_available(stored_path: str) -> bool:
    return resolve_checkpoint_file(stored_path) is not None


def _safe_filename(name: str, fallback: str) -> str:
    base = Path(name).name
    cleaned = _SAFE_NAME.sub("_", base).strip("._")
    if not cleaned.lower().endswith(".pt"):
        cleaned = f"{cleaned or fallback}.pt"
    if cleaned in {".", ".."} or not cleaned:
        cleaned = f"{fallback}.pt"
    return cleaned


def upload_checkpoint_file(
    db: Session,
    *,
    checkpoint_id: UUID,
    filename: str,
    data: bytes,
) -> Checkpoint:
    settings = get_settings()
    max_bytes = int(settings.checkpoint_max_upload_mb) * 1024 * 1024
    if not data:
        raise ValueError("Empty file")
    if len(data) > max_bytes:
        raise ValueError(
            f"File exceeds max size of {settings.checkpoint_max_upload_mb} MB"
        )

    checkpoint = db.get(Checkpoint, checkpoint_id)
    if checkpoint is None:
        raise LookupError("Checkpoint not found")

    preferred = Path(checkpoint.checkpoint_path).name or f"{checkpoint_id}.pt"
    safe_name = _safe_filename(filename or preferred, str(checkpoint_id))
    # Prefer experiment-linked name from DB path when upload has generic name
    if preferred.lower().endswith(".pt") and (
        not filename or filename.lower() in {"blob", "file", "checkpoint.pt"}
    ):
        safe_name = _safe_filename(preferred, str(checkpoint_id))

    dest = storage_dir() / safe_name
    dest.write_bytes(data)

    # Store repo-relative path for portability
    try:
        rel = dest.relative_to(REPO_ROOT).as_posix()
    except ValueError:
        rel = str(dest)

    meta = dict(checkpoint.metadata_json or {})
    meta.update(
        {
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
            "original_filename": filename,
            "stored_filename": safe_name,
            "file_size_bytes": len(data),
            "file_available": True,
        }
    )
    checkpoint.checkpoint_path = rel
    checkpoint.metadata_json = meta
    db.commit()
    db.refresh(checkpoint)
    return checkpoint
