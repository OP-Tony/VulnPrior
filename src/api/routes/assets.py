"""Asset inventory and web-app context CRUD routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from src.api.repository import (
    asset_row_to_schema,
    asset_schema_to_row,
    load_all_assets,
)
from src.core.db import get_db
from src.core.models_db import AssetRow
from src.core.schemas import Asset

router = APIRouter(prefix="/assets", tags=["assets"])


@router.get("", response_model=list[Asset])
def list_assets(db: Session = Depends(get_db)) -> list[Asset]:
    return load_all_assets(db)


@router.get("/{asset_id}", response_model=Asset)
def get_asset(asset_id: str, db: Session = Depends(get_db)) -> Asset:
    row = db.get(AssetRow, asset_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Asset '{asset_id}' not found")
    return asset_row_to_schema(row)


@router.post("", response_model=Asset, status_code=status.HTTP_201_CREATED)
def create_asset(asset: Asset, db: Session = Depends(get_db)) -> Asset:
    if db.get(AssetRow, asset.id) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Asset '{asset.id}' already exists",
        )
    db.add(asset_schema_to_row(asset))
    db.commit()
    return asset


@router.put("/{asset_id}", response_model=Asset)
def update_asset(asset_id: str, asset: Asset, db: Session = Depends(get_db)) -> Asset:
    if asset.id != asset_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Path asset_id must match payload id",
        )
    row = db.get(AssetRow, asset_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Asset '{asset_id}' not found")
    db.merge(asset_schema_to_row(asset))
    db.commit()
    return asset
