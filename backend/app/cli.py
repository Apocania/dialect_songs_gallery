import argparse
from pathlib import Path

from app.core.config import settings
from app.db.session import SessionLocal
from app.services.importer import import_dataset


def main():
    parser = argparse.ArgumentParser(description="校验并导入歌曲资料；已有歌曲不会被覆盖")
    parser.add_argument("dataset", type=Path)
    args = parser.parse_args()
    with SessionLocal() as session:
        count = import_dataset(session, args.dataset, settings.media_root)
    print(f"导入完成：{count} 首歌曲")


if __name__ == "__main__":
    main()
