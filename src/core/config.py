"""Application settings and YAML policy/config loader."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
CONFIGS_DIR = PROJECT_ROOT / "configs"
FIXTURES_DIR = PROJECT_ROOT / "data" / "fixtures"
EXPERIMENTS_DIR = PROJECT_ROOT / "experiments"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = f"sqlite:///{(PROJECT_ROOT / 'data' / 'vulnprior.db').as_posix()}"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    auto_seed_demo: bool = True
    nvd_api_key: str = ""
    enable_local_llm: bool = False
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2:3b"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def _load_yaml(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as fh:
        return yaml.safe_load(fh) or {}


@lru_cache(maxsize=1)
def get_policy_config() -> dict[str, Any]:
    return _load_yaml(CONFIGS_DIR / "policy.yaml")


@lru_cache(maxsize=1)
def get_data_config() -> dict[str, Any]:
    return _load_yaml(CONFIGS_DIR / "data.yaml")


@lru_cache(maxsize=1)
def get_model_config() -> dict[str, Any]:
    return _load_yaml(CONFIGS_DIR / "model.yaml")
