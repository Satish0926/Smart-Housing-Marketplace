from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    app_name: str = Field("Smart Housing System API", alias="APP_NAME")
    api_v1_prefix: str = Field("/api/v1", alias="API_V1_PREFIX")
    environment: str = Field("development", alias="ENVIRONMENT")
    debug: bool = Field(False, alias="APP_DEBUG")

    mongodb_uri: str = Field(..., alias="MONGODB_URI")
    mongodb_db_name: str = Field("smart_housing", alias="MONGODB_DB_NAME")
    mongodb_connect_retries: int = Field(8, alias="MONGODB_CONNECT_RETRIES")
    mongodb_connect_retry_delay_seconds: float = Field(2.0, alias="MONGODB_CONNECT_RETRY_DELAY_SECONDS")

    jwt_secret_key: str = Field(..., alias="JWT_SECRET_KEY")
    jwt_algorithm: str = Field("HS256", alias="JWT_ALGORITHM")
    access_token_expire_minutes: int = Field(15, alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    refresh_token_expire_days: int = Field(30, alias="REFRESH_TOKEN_EXPIRE_DAYS")

    backend_base_url: str = Field("http://localhost:8000", alias="BACKEND_BASE_URL")
    frontend_base_url: str = Field("http://localhost:5173", alias="FRONTEND_BASE_URL")
    cors_origins: str = Field("http://localhost:5173", alias="CORS_ORIGINS")

    upload_dir: Path = BASE_DIR / "uploads"
    property_image_dir: Path = upload_dir / "properties"
    agreement_dir: Path = upload_dir / "agreements"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
