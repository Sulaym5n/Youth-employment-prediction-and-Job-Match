"""Runtime settings for the ML service (environment variables / .env)."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    ml_api_key: str = ""
    ml_artifact_dir: Path = BASE_DIR / "app" / "models" / "artifacts"
    ml_dataset_path: Path = BASE_DIR / "datasets" / "LFS_Final.dta"
    max_vacancies_per_request: int = 500

    def artifact_dir(self) -> Path:
        p = Path(self.ml_artifact_dir)
        return p if p.is_absolute() else BASE_DIR / p


@lru_cache
def get_settings() -> Settings:
    return Settings()
