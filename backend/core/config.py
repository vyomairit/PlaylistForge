from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    client_id: str
    client_secret: str
    redirect_uri: str
    frontend_url: str = "http://localhost:5173"

    upstash_redis_rest_url: str
    upstash_redis_rest_token: str

    session_secret: str
    allowed_origins: list[str] = ["http://localhost:5173"]

    supabase_user: str
    supabase_password: str
    supabase_host: str
    supabase_port: int
    supabase_db: str

    model_config = SettingsConfigDict(
        env_file=(".env", ".dev.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
