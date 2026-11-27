from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models import LyricLine, Recording, Song


def list_songs(session: Session, *, q: str, dialect: str | None, limit: int, offset: int):
    filters = []
    if q:
        pattern = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        filters.append(Song.title.ilike(pattern, escape="\\"))
    if dialect:
        filters.append(Song.dialect == dialect)
    total = session.scalar(select(func.count()).select_from(Song).where(*filters))
    rows = session.scalars(
        select(Song)
        .where(*filters)
        .options(selectinload(Song.recordings))
        .order_by(Song.title, Song.id)
        .limit(limit)
        .offset(offset)
    ).all()
    return {"items": rows, "total": total, "limit": limit, "offset": offset}


def get_song(session: Session, song_id: str):
    return session.scalar(
        select(Song).where(Song.id == song_id).options(selectinload(Song.recordings))
    )


def get_recording(session: Session, recording_id: str):
    return session.scalar(
        select(Recording)
        .where(Recording.id == recording_id)
        .options(selectinload(Recording.lines).selectinload(LyricLine.syllables))
    )
