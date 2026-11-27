from pathlib import Path

from mujica_pipeline.validate import load_dataset
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import LyricLine, Recording, Song, Syllable


def import_dataset(session: Session, path: Path, media_root: Path) -> int:
    """Validate everything first; append one dataset atomically, never overwrite research data."""
    dataset = load_dataset(path, media_root)
    with session.begin():
        existing = session.scalar(select(Song.id).where(Song.id.in_([s.id for s in dataset.songs])))
        if existing:
            raise ValueError(f"歌曲已存在，拒绝覆盖：{existing}")
        for song in dataset.songs:
            row = Song(**song.model_dump(exclude={"recordings"}))
            for recording in song.recordings:
                rec = Recording(**recording.model_dump(exclude={"lines"}))
                for line in recording.lines:
                    lyr = LyricLine(**line.model_dump(exclude={"syllables"}))
                    lyr.syllables = [
                        Syllable(**syllable.model_dump()) for syllable in line.syllables
                    ]
                    rec.lines.append(lyr)
                row.recordings.append(rec)
            session.add(row)
    return len(dataset.songs)
