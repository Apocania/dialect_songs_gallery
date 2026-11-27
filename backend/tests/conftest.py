import os
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from app.db.session import get_session
from app.main import app
from app.services.importer import import_dataset
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def session():
    url = os.environ.get("TEST_DATABASE_URL", "sqlite+pysqlite://")
    postgres = url.startswith("postgresql")
    options = (
        {} if postgres else {"connect_args": {"check_same_thread": False}, "poolclass": StaticPool}
    )
    engine = create_engine(url, **options)
    if not postgres:

        @event.listens_for(engine, "connect")
        def enforce_foreign_keys(dbapi_connection, _):
            dbapi_connection.execute("PRAGMA foreign_keys=ON")

    connection = engine.connect()
    schema = "test_" + uuid4().hex
    if postgres:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
        connection.execute(text(f'SET search_path TO "{schema}"'))
        connection.commit()
    config = Config(str(ROOT / "backend/alembic.ini"))
    config.attributes["connection"] = connection
    command.upgrade(config, "head")
    connection.commit()
    db = Session(bind=connection, expire_on_commit=False)
    try:
        yield db
    finally:
        db.close()
        connection.rollback()
        if postgres:
            connection.execute(text("SET search_path TO public"))
            connection.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
            connection.commit()
        connection.close()
        engine.dispose()


@pytest.fixture
def seeded(session):
    import_dataset(session, ROOT / "tests/fixtures/demo.json", ROOT / "tests/fixtures/media")
    return session


@pytest.fixture
def client(seeded):
    app.dependency_overrides[get_session] = lambda: seeded
    media_route = next(route for route in app.routes if getattr(route, "path", "") == "/media")
    original_dirs = media_route.app.all_directories
    media_route.app.all_directories = [str(ROOT / "tests/fixtures/media")]
    with TestClient(app) as client:
        yield client
    media_route.app.all_directories = original_dirs
    app.dependency_overrides.clear()
