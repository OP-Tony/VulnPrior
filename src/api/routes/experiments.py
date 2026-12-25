"""Experiment results route serving real metrics.json when available, else preview fixture."""

from __future__ import annotations

import json

from fastapi import APIRouter, HTTPException, status

from src.core.config import EXPERIMENTS_DIR, FIXTURES_DIR
from src.core.schemas import BenchmarkPayload

router = APIRouter(prefix="/experiments", tags=["experiments"])


@router.get("/latest", response_model=BenchmarkPayload)
def get_latest_experiment() -> BenchmarkPayload:
    real_metrics = EXPERIMENTS_DIR / "metrics.json"
    if real_metrics.exists():
        return BenchmarkPayload.model_validate(json.loads(real_metrics.read_text(encoding="utf-8")))

    preview = FIXTURES_DIR / "benchmark_preview.json"
    if preview.exists():
        return BenchmarkPayload.model_validate(json.loads(preview.read_text(encoding="utf-8")))

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="No experiment metrics or preview fixture found.",
    )
