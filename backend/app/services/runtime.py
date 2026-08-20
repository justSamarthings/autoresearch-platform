from __future__ import annotations

import json
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from backend.app.models import Checkpoint, Evaluation, InferenceRun

REPO_ROOT = Path(__file__).resolve().parents[3]
TRAINING_DIR = REPO_ROOT / "training"


def resolve_checkpoint_file(stored_path: str) -> Path | None:
    """Return an existing file path for a checkpoint reference, if reachable."""
    name = Path(stored_path).name
    candidates = [
        Path(stored_path),
        REPO_ROOT / stored_path,
        TRAINING_DIR / stored_path,
        TRAINING_DIR / "artifacts" / "checkpoints" / name,
        REPO_ROOT / "training" / "artifacts" / "checkpoints" / name,
    ]

    seen: set[str] = set()
    for path in candidates:
        key = str(path)
        if key in seen:
            continue
        seen.add(key)
        if path.is_file():
            return path.resolve()
    return None


def _python_bin() -> str:
    return os.environ.get("AUTORESEARCH_PYTHON", sys.executable)


def _run_training_json(script: str, args: list[str], timeout: int = 600) -> dict:
    cmd = [_python_bin(), str(TRAINING_DIR / script), *args, "--json"]
    env = os.environ.copy()
    env["PYTHONPATH"] = str(TRAINING_DIR) + os.pathsep + env.get("PYTHONPATH", "")
    proc = subprocess.run(
        cmd,
        cwd=str(TRAINING_DIR),
        capture_output=True,
        text=True,
        timeout=timeout,
        env=env,
        check=False,
    )
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "").strip()
        raise RuntimeError(err[-2000:] or f"{script} failed with code {proc.returncode}")
    lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
    if not lines:
        raise RuntimeError(f"{script} produced no output")
    try:
        return json.loads(lines[-1])
    except json.JSONDecodeError as e:
        raise RuntimeError(f"Failed to parse {script} JSON: {e}: {lines[-1][:500]}") from e


def get_checkpoint(db: Session, checkpoint_id: UUID) -> Checkpoint | None:
    return db.get(Checkpoint, checkpoint_id)


def list_evaluations(db: Session, *, limit: int = 50, offset: int = 0) -> tuple[list[Evaluation], int]:
    total = db.scalar(select(func.count()).select_from(Evaluation)) or 0
    items = db.scalars(
        select(Evaluation)
        .options(selectinload(Evaluation.checkpoint))
        .order_by(Evaluation.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return list(items), int(total)


def list_inference_runs(
    db: Session, *, limit: int = 50, offset: int = 0
) -> tuple[list[InferenceRun], int]:
    total = db.scalar(select(func.count()).select_from(InferenceRun)) or 0
    items = db.scalars(
        select(InferenceRun)
        .options(selectinload(InferenceRun.checkpoint))
        .order_by(InferenceRun.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return list(items), int(total)


def get_evaluation(db: Session, evaluation_id: UUID) -> Evaluation | None:
    return db.scalars(
        select(Evaluation)
        .where(Evaluation.id == evaluation_id)
        .options(selectinload(Evaluation.checkpoint))
    ).first()


def get_inference_run(db: Session, run_id: UUID) -> InferenceRun | None:
    return db.scalars(
        select(InferenceRun)
        .where(InferenceRun.id == run_id)
        .options(selectinload(InferenceRun.checkpoint))
    ).first()


def create_evaluation(
    db: Session,
    *,
    checkpoint_id: UUID,
    dataset: str = "tinystories-val",
    configuration: dict | None = None,
    run: bool = True,
    metrics: dict | None = None,
) -> Evaluation:
    checkpoint = get_checkpoint(db, checkpoint_id)
    if checkpoint is None:
        raise LookupError("Checkpoint not found")

    started = datetime.now(timezone.utc)
    evaluation = Evaluation(
        checkpoint_id=checkpoint.id,
        experiment_uuid=checkpoint.experiment_uuid,
        dataset=dataset,
        status="pending",
        configuration=configuration or {},
        metrics=None,
        started_at=started,
    )
    db.add(evaluation)
    db.flush()

    if not run:
        if not metrics:
            raise ValueError("metrics required when run=false")
        evaluation.status = "completed"
        evaluation.metrics = metrics
        evaluation.completed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(evaluation)
        return evaluation

    path = resolve_checkpoint_file(checkpoint.checkpoint_path)
    if path is None:
        evaluation.status = "failed"
        evaluation.metrics = {
            "error": "checkpoint_file_unavailable",
            "detail": (
                f"File not found for reference {checkpoint.checkpoint_path}. "
                "Place the .pt under training/artifacts/checkpoints/ or set an absolute path, "
                "or POST with run=false and metrics from a Colab eval."
            ),
        }
        evaluation.completed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(evaluation)
        return evaluation

    try:
        batch_size = int((configuration or {}).get("batch_size", 8))
        device = (configuration or {}).get("device") or "cpu"
        result = _run_training_json(
            "eval_checkpoint.py",
            [
                "--checkpoint",
                str(path),
                "--batch-size",
                str(batch_size),
                "--device",
                str(device),
            ],
            timeout=int(os.environ.get("AUTORESEARCH_EVAL_TIMEOUT", "900")),
        )
        evaluation.status = "completed"
        evaluation.metrics = result.get("metrics") or {}
        evaluation.configuration = {
            **(evaluation.configuration or {}),
            **(result.get("configuration") or {}),
            "resolved_checkpoint_path": str(path),
        }
        evaluation.dataset = result.get("dataset") or dataset
    except Exception as e:  # noqa: BLE001 — store failure on the row
        evaluation.status = "failed"
        evaluation.metrics = {"error": str(e)}
    evaluation.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(evaluation)
    return evaluation


def create_inference_run(
    db: Session,
    *,
    checkpoint_id: UUID,
    prompt: str,
    generation_params: dict | None = None,
    run: bool = True,
    output_text: str | None = None,
) -> InferenceRun:
    checkpoint = get_checkpoint(db, checkpoint_id)
    if checkpoint is None:
        raise LookupError("Checkpoint not found")

    params = {
        "max_new_tokens": 64,
        "temperature": 0.8,
        "top_k": 50,
        "device": "cpu",
        **(generation_params or {}),
    }

    if not run:
        if output_text is None:
            raise ValueError("output_text required when run=false")
        row = InferenceRun(
            checkpoint_id=checkpoint.id,
            prompt=prompt,
            output_text=output_text,
            generation_params=params,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
        return row

    path = resolve_checkpoint_file(checkpoint.checkpoint_path)
    row = InferenceRun(
        checkpoint_id=checkpoint.id,
        prompt=prompt,
        output_text=None,
        generation_params=params,
    )
    db.add(row)
    db.flush()

    if path is None:
        row.output_text = (
            "[error] checkpoint file unavailable locally. "
            f"Expected file for {checkpoint.checkpoint_path}. "
            "Copy the .pt into training/artifacts/checkpoints/ or POST with run=false."
        )
        row.generation_params = {**params, "error": "checkpoint_file_unavailable"}
        db.commit()
        db.refresh(row)
        return row

    try:
        result = _run_training_json(
            "infer.py",
            [
                "--checkpoint",
                str(path),
                "--prompt",
                prompt,
                "--max-new-tokens",
                str(int(params.get("max_new_tokens", 64))),
                "--temperature",
                str(float(params.get("temperature", 0.8))),
                "--top-k",
                str(int(params.get("top_k", 50))),
                "--device",
                str(params.get("device", "cpu")),
            ],
            timeout=int(os.environ.get("AUTORESEARCH_INFER_TIMEOUT", "300")),
        )
        row.output_text = result.get("output_text") or ""
        row.generation_params = {
            **params,
            **(result.get("generation_params") or {}),
            "resolved_checkpoint_path": str(path),
        }
    except Exception as e:  # noqa: BLE001
        row.output_text = f"[error] {e}"
        row.generation_params = {**params, "error": str(e)}
    db.commit()
    db.refresh(row)
    return row
