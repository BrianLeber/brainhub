from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://brainhub:brainhub_dev@localhost:5432/brainhub"
    database_url_sync: str = "postgresql://brainhub:brainhub_dev@localhost:5432/brainhub"
    secret_key: str = "dev_secret_key"
    embed_model: str = "all-MiniLM-L6-v2"
    api_token: str = ""  # empty = auth disabled (local dev)

    class Config:
        env_file = ".env"


settings = Settings()
