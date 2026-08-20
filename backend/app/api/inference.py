from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from backend.app.db.session import get_db
from backend.app.services import runtime as runtime_service

router = APIRouter(prefix="/inference", tags=["inference"])


class InferenceCreate(BaseModel):
    checkpoint_id: UUID
    prompt: str = Field(..., min_length=1)
    generation_params: dict | None = None
    run: bool = True
    output_text: str | None = None


class InferenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    checkpoint_id: UUID
    prompt: str
    output_text: str | None
    generation_params: dict | None
    created_at: object
    checkpoint_path: str | None = None


class InferenceListResponse(BaseModel):
    items: list[InferenceOut]
    total: int
    limit: int
    offset: int


def _to_out(row) -> InferenceOut:
    path = row.checkpoint.checkpoint_path if getattr(row, "checkpoint", None) else None
    return InferenceOut(
        id=row.id,
        checkpoint_id=row.checkpoint_id,
        prompt=row.prompt,
        output_text=row.output_text,
        generation_params=row.generation_params,
        created_at=row.created_at,
        checkpoint_path=path,
    )


@router.get("", response_model=InferenceListResponse)
def list_inference(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> InferenceListResponse:
    items, total = runtime_service.list_inference_runs(db, limit=limit, offset=offset)
    return InferenceListResponse(
        items=[_to_out(i) for i in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=InferenceOut)
def create_inference(body: InferenceCreate, db: Session = Depends(get_db)) -> InferenceOut:
    try:
        row = runtime_service.create_inference_run(
            db,
            checkpoint_id=body.checkpoint_id,
            prompt=body.prompt,
            generation_params=body.generation_params,
            run=body.run,
            output_text=body.output_text,
        )
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    loaded = runtime_service.get_inference_run(db, row.id)
    return _to_out(loaded or row)


@router.get("/{run_id}", response_model=InferenceOut)
def get_inference(run_id: UUID, db: Session = Depends(get_db)) -> InferenceOut:
    row = runtime_service.get_inference_run(db, run_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Inference run not found")
    return _to_out(row)
