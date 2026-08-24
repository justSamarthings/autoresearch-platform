# PROJECT_CONTEXT.md

Living project context for **AutoResearch Experiment Platform**.
Maintain this file only — do not add parallel status/architecture docs.
Owner/developer: project author (do not attribute authorship to AI/Cursor).

---

## 1. Project purpose

Personal open-source ML engineering platform around Karpathy AutoResearch:

`program.md` → agent edits `train.py` → fixed-time train → `val_bpb` → keep/discard → repeat

MVP pillars: **automated experimentation**, **evaluation**, **inference**, with visible research lineage.

## 2. Current architecture

```
Google Colab (GPU) → result JSON → register_experiment.py → FastAPI → Supabase
                                                                    ↓
                                              Next.js dashboard (localhost:3000)
                                              Overview · Experiments · Compare
                                              Progress · Checkpoints (upload .pt)
                                              Evaluate · Inference · Detail
```

Training never imports Supabase/FastAPI. Checkpoint **files** stay on disk (DB stores path/metadata only).
Eval/inference: API may subprocess `training/eval_checkpoint.py` / `training/infer.py` when `.pt` is local, or accept external results with `run=false`.
Upload: `POST /api/v1/checkpoints/{id}/upload` stores under `training/artifacts/checkpoints/` (configurable).

## 3. Tech stack

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind |
| Backend | FastAPI, SQLAlchemy 2, Alembic |
| Database | PostgreSQL (Supabase) |
| Training | TinyStories AutoResearch under `training/` |

## 4. Repository structure

```
/
├── frontend/     # Dashboard (Phases 5–8)
├── backend/      # API + schema
├── training/     # AutoResearch worker + infer/eval helpers
├── scripts/      # Colab + registration helpers
├── tests/
└── PROJECT_CONTEXT.md
```

## 5. Database schema

`experiments`, `experiment_metrics`, `checkpoints`, `evaluations`, `inference_runs`.

## 6. Design decisions

- Primary metric: **val_bpb** (lower is better).
- Idempotent ingest by `experiment_id`.
- Dashboard reads live GET APIs only (no mock experiment rows).
- Compare throughput = `total_tokens / training_seconds` from stored metrics when present (never invented).
- Ports: UI `:3000`, API `:8000` (must be this app, not GXAssistant).

## 7. Current implementation status

**Phases 0–8 complete** (Phase 8 upload implemented; commit when ready).

## 8. Completed tasks

- [x] Phases 1–5 (scaffold → train → API/DB → register → overview/list/detail)
- [x] Phase 6: `/compare`, `/progress`, `/checkpoints`
- [x] Phase 7: eval + inference APIs/UI + `training/eval_checkpoint.py` / `infer.py`
- [x] Phase 8: checkpoint `.pt` upload + `file_available` on checkpoint APIs

Key commits: through `1986f3b` (Phases 6–7 on origin); Phase 8 pending commit.

## 9. Current task

None — waiting for commit/push instructions (or next phase).

## 10. Known limitations

- No auth (uploads are open while API is exposed).
- Local `run=true` needs a reachable `.pt` (upload or copy into storage dir); Colab-only files can still use `run=false`.
- Parent lineage only shows when `parent_experiment_id` is set on ingest.
- FA3 → SDPA fallback on many Colab GPUs.
- Keep secrets in gitignored `.env` only.

## 11. Next planned tasks (Phase 9+)

1. Auth / public harden
2. Richer git diff on experiment detail
3. Optional: stream large uploads / remote object storage

## 12. Important commands

```bash
backend/.venv/Scripts/uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
cd frontend && npx next dev -p 3000
backend/.venv/Scripts/python -m pytest tests -q
cd frontend && npx tsc --noEmit && npm run build
```

## 13. Environment variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Supabase (backend/.env) |
| `AUTORESEARCH_API_URL` | Colab → API registration |
| `NEXT_PUBLIC_API_URL` | Dashboard → API |
| `AUTORESEARCH_PYTHON` | Optional Python for eval/infer subprocess |
| `AUTORESEARCH_EVAL_TIMEOUT` / `AUTORESEARCH_INFER_TIMEOUT` | Subprocess timeouts (seconds) |
| `CHECKPOINT_STORAGE_DIR` | Where uploaded `.pt` files are stored |
| `CHECKPOINT_MAX_UPLOAD_MB` | Upload size cap (default 512) |

## 14. UI routes

| Route | Purpose |
|-------|---------|
| `/` | Overview stats + best model |
| `/experiments` | List + status filter |
| `/experiments/[id]` | Detail |
| `/compare` | Multi-select comparison (`?ids=a,b`) |
| `/progress` | val_bpb over experiment sequence |
| `/checkpoints` | Checkpoint metadata + `.pt` upload |
| `/evaluate` | Manual eval (`?checkpoint=uuid`) |
| `/inference` | Prompt → generate (`?checkpoint=uuid`) |

## 15. Training defaults

`MAX_SEQ_LEN=256`, `VOCAB_SIZE=1024`, `TIME_BUDGET=300`, `EVAL_TOKENS=65536`, `DEPTH=4`, `WINDOW_PATTERN="L"`, `DEVICE_BATCH_SIZE=32`, `TOTAL_BATCH_SIZE=16384`.

## 16. Do not accidentally change

- No AI/Cursor authorship claims.
- Training decoupled from DB/API.
- No checkpoint binaries in Postgres.
- `val_bpb` stays primary metric.
- Only this file as living project context.
- Stop after each phase until instructed.
