from functools import lru_cache

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    api_access_key: SecretStr | None = None
    biometric_encryption_key: SecretStr | None = None
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_database: str = "face_recognition"
    frontend_origins: str = "http://localhost:5173"
    model_dir: str = "./models"
    max_image_bytes: int = Field(default=5 * 1024 * 1024, gt=0)
    max_image_dimension: int = Field(default=4096, gt=0)
    recognition_threshold: float = Field(default=0.40, ge=0.0, le=1.0)
    consent_version: str = "1.0"
    log_level: str = "INFO"
    duplicate_enrollment_threshold: float = 0.55

    @field_validator("frontend_origins")
    @classmethod
    def validate_origins(cls, value: str) -> str:
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if not origins or "*" in origins:
            raise ValueError("Configure one or more explicit frontend origins; wildcard CORS is not allowed.")
        return ",".join(origins)

    @field_validator("api_access_key")
    @classmethod
    def validate_api_key(cls, value: SecretStr | None) -> SecretStr | None:
        if value is not None and value.get_secret_value() and len(value.get_secret_value()) < 32:
            raise ValueError("API_ACCESS_KEY must contain at least 32 characters.")
        return value

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",")]


@lru_cache
def get_settings() -> Settings:
    return Settings()
