from pathlib import Path

from pydantic import BaseModel, computed_field
from pydantic_core import MultiHostUrl
from pydantic_settings import BaseSettings, SettingsConfigDict


class DbConfig(BaseModel):
    HOST: str
    PORT: int
    USER: str
    PASSWORD: str
    DB: str


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_ignore_empty=True,
        extra='ignore',
        env_nested_delimiter='_',
    )

    ROOT_DIR: Path = Path(__file__).parent.parent

    BASE_URL: str = 'url-redirect.ru'
    DEBUG: bool = False
    DEFAULT_REDIRECT_STATUS: int = 302
    APP_VERSION: str = '0.0.0'

    # Database
    POSTGRES: DbConfig

    @computed_field  # type: ignore[prop-decorator]
    @property
    def DATABASE_URL(self) -> str:  # noqa: N802
        dsn = MultiHostUrl.build(  # type: ignore[return-value]
            scheme='postgresql+asyncpg',
            username=self.POSTGRES.USER,
            password=self.POSTGRES.PASSWORD,
            host=self.POSTGRES.HOST,
            port=self.POSTGRES.PORT,
            path=self.POSTGRES.DB,
        )
        return str(dsn)


settings = Settings()
