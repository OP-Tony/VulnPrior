"""FastAPI entrypoint for VulnPrior-Web."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.api.repository import seed_from_fixture
from src.api.routes import assets, experiments, findings, policy, sync
from src.core.config import get_settings
from src.core.db import SessionLocal, init_db


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    settings = get_settings()
    init_db()
    if settings.auto_seed_demo:
        with SessionLocal() as db:
            seed_from_fixture(db, only_if_empty=True)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="VulnPrior-Web API",
        version="0.1.0",
        description=(
            "Explainable, point-in-time, context-aware web application vulnerability "
            "prioritization API. Raw threat signals, ML KEV-proxy likelihood, and local "
            "asset policy scores are kept strictly separate."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "vulnprior-web-api"}

    api_prefix = "/api/v1"
    app.include_router(sync.router, prefix=api_prefix)
    app.include_router(assets.router, prefix=api_prefix)
    app.include_router(findings.router, prefix=api_prefix)
    app.include_router(policy.router, prefix=api_prefix)
    app.include_router(experiments.router, prefix=api_prefix)
    return app


app = create_app()
