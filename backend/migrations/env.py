from alembic import context
from app.core.config import settings
from app.db.session import Base
from app.models import LyricLine, Recording, Song, Syllable  # noqa: F401
from sqlalchemy import create_engine, pool

config = context.config


def run(connection):
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    context.configure(url=settings.database_url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
elif config.attributes.get("connection") is not None:
    run(config.attributes["connection"])
else:
    with create_engine(settings.database_url, poolclass=pool.NullPool).connect() as connection:
        run(connection)
