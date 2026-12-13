from pathlib import Path

from psycopg.conninfo import make_conninfo
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    db_host: str = "localhost"
    db_port: int = 5432
    db_user: str = "postgres"
    db_password: str = ""
    db_name: str = "LS_Finance"
    db_sslmode: str = "prefer"
    jwt_secret: str = ""
    token_hours: int = 12
    cors_origins: str = "http://localhost:5180"
    backup_copy_dir: str = ""          # second place for backups (USB drive or OneDrive folder)
    pg_bin: str = r"C:\Program Files\PostgreSQL\18\bin"

    def dsn(self, db: str | None = None) -> str:
        return make_conninfo(host=self.db_host, port=self.db_port, user=self.db_user,
                             password=self.db_password or None, dbname=db or self.db_name,
                             sslmode=self.db_sslmode)


settings = Settings()
