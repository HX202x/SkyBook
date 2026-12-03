from pathlib import Path
from secrets import token_urlsafe
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[3] / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = "SkyBook"
    app_env: str = "development"

    # Database
    database_url: str = "sqlite:///./skybook.db"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Security
    secret_key: str = Field(default_factory=lambda: token_urlsafe(48))
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # Duffel API
    duffel_access_token: str = ""
    duffel_base_url: str = "https://api.duffel.com"
    duffel_api_version: str = "v2"

    # CORS
    cors_origins: str = "http://localhost:3000"


settings = Settings()
