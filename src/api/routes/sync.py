"""Threat-intelligence sync endpoint (offline fixture loader ready; live clients land in Phase 1)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from src.api.repository import seed_from_fixture
from src.core.db import get_db
from src.core.schemas import SyncRequest, SyncResponse

router = APIRouter(prefix="/sync", tags=["sync"])


@router.post("", response_model=SyncResponse)
def trigger_sync(payload: SyncRequest, db: Session = Depends(get_db)) -> SyncResponse:
    if payload.source == "fixtures":
        assets_n, findings_n = seed_from_fixture(db, only_if_empty=False)
        return SyncResponse(
            source="fixtures",
            status="ok",
            assets_loaded=assets_n,
            findings_loaded=findings_n,
            message="Loaded offline CS1–CS4 demo fixtures into SQLite.",
        )

    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail=(
            f"Live '{payload.source}' ingestion client is scheduled for Phase 1. "
            "Use source='fixtures' for offline demo mode."
        ),
    )
