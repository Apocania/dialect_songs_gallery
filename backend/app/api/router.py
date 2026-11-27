from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.db.session import get_session
from app.schemas.catalog import RecordingOut, SongOut, SongPage
from app.services import catalog

router = APIRouter(prefix="/api/v1")
Database = Annotated[Session, Depends(get_session)]


@router.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": "mujica-api"}


@router.get("/ready", tags=["system"])
def ready(session: Database):
    try:
        session.execute(text("SELECT 1 FROM songs LIMIT 1"))
    except SQLAlchemyError:
        raise HTTPException(503, "数据库尚未就绪，请检查连接与迁移") from None
    return {"status": "ready"}


@router.get("/songs", response_model=SongPage, tags=["catalog"])
def songs(
    session: Database,
    q: str = Query("", max_length=100),
    dialect: str | None = None,
    limit: int = Query(12, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    return catalog.list_songs(session, q=q.strip(), dialect=dialect, limit=limit, offset=offset)


@router.get("/songs/{song_id}", response_model=SongOut, tags=["catalog"])
def song(song_id: str, session: Database):
    row = catalog.get_song(session, song_id)
    if row is None:
        raise HTTPException(404, "歌曲不存在")
    return row


@router.get("/recordings/{recording_id}", response_model=RecordingOut, tags=["catalog"])
def recording(recording_id: str, session: Database):
    row = catalog.get_recording(session, recording_id)
    if row is None:
        raise HTTPException(404, "演唱版本不存在")
    return RecordingOut(
        id=row.id,
        song_id=row.song_id,
        title=row.title,
        performer=row.performer,
        duration_ms=row.duration_ms,
        is_demo=row.is_demo,
        source_label=row.source_label,
        audio_url="/media/" + quote(row.audio_path, safe="/"),
        lines=row.lines,
    )
