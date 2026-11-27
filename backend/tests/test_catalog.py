import json
from pathlib import Path

import pytest
from app.models import Song
from app.services.importer import import_dataset
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

ROOT = Path(__file__).resolve().parents[2]


def test_catalog_detail_and_alignment(client):
    listing = client.get("/api/v1/songs").json()
    assert listing["total"] == 1
    assert listing["items"][0]["is_demo"] is True
    recording_id = listing["items"][0]["recordings"][0]["id"]
    detail = client.get(f"/api/v1/recordings/{recording_id}").json()
    assert detail["audio_url"] == "/media/audio/demo.wav"
    syllables = detail["lines"][0]["syllables"]
    assert "".join(s["text"] for s in syllables) == "月落江边舟归"
    assert syllables[4]["start_ms"] == 5000
    assert detail["duration_ms"] == 9000


def test_search_pagination_and_literal_wildcards(client):
    assert client.get("/api/v1/songs", params={"q": "江边"}).json()["total"] == 1
    assert client.get("/api/v1/songs", params={"q": "%"}).json()["total"] == 0
    assert client.get("/api/v1/songs", params={"q": "_"}).json()["total"] == 0
    assert client.get("/api/v1/songs?offset=1").json()["items"] == []
    assert client.get("/api/v1/songs?dialect=粤语").json()["total"] == 0
    assert client.get("/api/v1/songs?limit=101").status_code == 422
    assert client.get("/api/v1/songs?offset=-1").status_code == 422


def test_unknown_resources_and_health(client):
    assert client.get("/api/v1/songs/missing").status_code == 404
    assert client.get("/api/v1/recordings/missing").status_code == 404
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/ready").status_code == 200


def test_audio_range_and_missing_media(client):
    response = client.get("/media/audio/demo.wav", headers={"Range": "bytes=0-127"})
    assert response.status_code == 206
    assert len(response.content) == 128
    assert response.content[:4] == b"RIFF"
    assert client.get("/media/missing.wav").status_code == 404


def test_import_refuses_overwrite(seeded):
    with pytest.raises(ValueError, match="拒绝覆盖"):
        import_dataset(seeded, ROOT / "tests/fixtures/demo.json", ROOT / "tests/fixtures/media")
    assert seeded.scalar(select(func.count()).select_from(Song)) == 1


def test_failed_import_is_atomic(seeded, tmp_path):
    seeded.expunge_all()
    data = json.loads((ROOT / "tests/fixtures/demo.json").read_text())
    data["songs"][0]["id"] = "new-song-with-conflicting-recording"
    path = tmp_path / "conflict.json"
    path.write_text(json.dumps(data))
    with pytest.raises(IntegrityError):
        import_dataset(seeded, path, ROOT / "tests/fixtures/media")
    assert seeded.scalar(select(func.count()).select_from(Song)) == 1


def test_migration_matches_orm(session):
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    from app.db.session import Base

    context = MigrationContext.configure(session.connection())
    assert compare_metadata(context, Base.metadata) == []
