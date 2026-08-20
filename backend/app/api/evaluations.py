from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from backend.app.db.session import get_db
from backend.app.services import runtime as runtime_service

router = APIRouter(prefix="/evaluations", tags=["evaluations"])


class EvaluationCreate(BaseModel):
    checkpoint_id: UUID
    dataset: str = "tinystories-val"
    configuration: dict | None = None
    run: bool = True
    metrics: dict | None = None


class EvaluationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    checkpoint_id: UUID
    experiment_uuid: UUID | None
    dataset: str | None
    status: str
    configuration: dict | None
    metrics: dict | None
    started_at: object | None
    completed_at: object | None
    created_at: object
    checkpoint_path: str | None = None


class EvaluationListResponse(BaseModel):
    items: list[EvaluationOut]
    total: int
    limit: int
    offset: int


def _to_out(row) -> EvaluationOut:
    path = row.checkpoint.checkpoint_path if getattr(row, "checkpoint", None) else None
    return EvaluationOut(
        id=row.id,
        checkpoint_id=row.checkpoint_id,
        experiment_uuid=row.experiment_uuid,
        dataset=row.dataset,
        status=row.status,
        configuration=row.configuration,
        metrics=row.metrics,
        started_at=row.started_at,
        completed_at=row.completed_at,
        created_at=row.created_at,
        checkpoint_path=path,
    )


@router.get("", response_model=EvaluationListResponse)
def list_evaluations(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> EvaluationListResponse:
    items, total = runtime_service.list_evaluations(db, limit=limit, offset=offset)
    return EvaluationListResponse(
        items=[_to_out(i) for i in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=EvaluationOut)
def create_evaluation(
    body: EvaluationCreate, db: Session = Depends(get_db)
) -> EvaluationOut:
    try:
        row = runtime_service.create_evaluation(
            db,
            checkpoint_id=body.checkpoint_id,
            dataset=body.dataset,
            configuration=body.configuration,
            run=body.run,
            metrics=body.metrics,
        )
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    # Reload with relationship for path
    loaded = runtime_service.get_evaluation(db, row.id)
    return _to_out(loaded or row)


@router.get("/{evaluation_id}", response_model=EvaluationOut)
def get_evaluation(evaluation_id: UUID, db: Session = Depends(get_db)) -> EvaluationOut:
    row = runtime_service.get_evaluation(db, evaluation_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    return _to_out(row)
