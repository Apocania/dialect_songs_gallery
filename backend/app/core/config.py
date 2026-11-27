from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=PROJECT_ROOT / ".env", extra="ignore")
    database_url: str = "postgresql+psycopg://mujica:mujica_dev_only@127.0.0.1:5432/mujica"
    media_root: Path = PROJECT_ROOT / "storage"
    cors_origins: list[str] = ["http://localhost:5180", "http://127.0.0.1:5180"]


settings = Settings()
