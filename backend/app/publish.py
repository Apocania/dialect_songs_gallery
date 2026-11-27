"""Project validated exhibition metadata into the existing catalog, with a recovery snapshot."""

import argparse
import json
import time
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.content import CONTENT_PATH, ROOT, CatalogContent, validate_content
from app.db.session import SessionLocal
from app.models import LyricLine, Recording, Song, Syllable


def publish(session: Session, content: CatalogContent, backup_dir: Path):
    with session.begin():
        snapshot = {}
        for model in [Song, Recording, LyricLine, Syllable]:
            snapshot[model.__tablename__] = [
                {column.name: getattr(row, column.name) for column in model.__table__.columns}
                for row in session.scalars(select(model)).all()
            ]
        backup_dir.mkdir(parents=True, exist_ok=True)
        backup = backup_dir / f"catalog-{time.time_ns()}.json"
        backup.write_text(
            json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        keep = [song.id for song in content.songs]
        stale = select(Song.id).where(Song.id.not_in(keep))
        recordings = select(Recording.id).where(Recording.song_id.in_(stale))
        lines = select(LyricLine.id).where(LyricLine.recording_id.in_(recordings))
        session.execute(delete(Syllable).where(Syllable.line_id.in_(lines)))
        session.execute(delete(LyricLine).where(LyricLine.recording_id.in_(recordings)))
        session.execute(delete(Recording).where(Recording.song_id.in_(stale)))
        session.execute(delete(Song).where(Song.id.not_in(keep)))
        for item in content.songs:
            row = session.get(Song, item.id)
            if row is None:
                row = Song(id=item.id)
                session.add(row)
            row.title, row.dialect, row.summary, row.is_demo = (
                item.title,
                item.dialect,
                item.summary,
                False,
            )
    return backup


def main():
    parser = argparse.ArgumentParser(description="校验并同步展览曲目；未收录旧曲目在备份后移除")
    parser.add_argument("--check", action="store_true", help="仅校验本地结构与素材")
    parser.add_argument("--backup-dir", type=Path, default=ROOT / ".runtime/backups")
    args = parser.parse_args()
    content = validate_content(
        json.loads(CONTENT_PATH.read_text(encoding="utf-8")), check_files=args.check
    )
    if args.check:
        print(f"内容及素材校验通过：{len(content.songs)} 首歌曲")
        return
    with SessionLocal() as session:
        backup = publish(session, content, args.backup_dir)
    print(f"目录同步完成：{len(content.songs)} 首歌曲。恢复快照：{backup}")


if __name__ == "__main__":
    main()
