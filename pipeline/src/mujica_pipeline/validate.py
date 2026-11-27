"""Validate an import dataset and its local WAV media before database writes."""

import argparse
import wave
from pathlib import Path

from mujica_pipeline.schemas import Dataset


def load_dataset(path: Path, media_root: Path) -> Dataset:
    dataset = Dataset.model_validate_json(path.read_text(encoding="utf-8"))
    media_root = media_root.resolve()
    for song in dataset.songs:
        for recording in song.recordings:
            audio = (media_root / recording.audio_path).resolve()
            if not audio.is_relative_to(media_root) or not audio.is_file():
                raise ValueError(f"音频不存在或超出媒体目录：{recording.audio_path}")
            if audio.suffix.lower() != ".wav":
                raise ValueError("当前导入器仅校验 WAV；其他格式需接入解码时长校验后导入")
            with wave.open(str(audio), "rb") as stream:
                duration = stream.getnframes() / stream.getframerate() * 1000
            if abs(duration - recording.duration_ms) > 50:
                raise ValueError(f"音频实际时长与标注不一致：{recording.id}")
    return dataset


def main():
    parser = argparse.ArgumentParser(description="校验研究数据与音频，不写入数据库")
    parser.add_argument("dataset", type=Path)
    parser.add_argument("--media-root", type=Path, required=True)
    args = parser.parse_args()
    dataset = load_dataset(args.dataset, args.media_root)
    print(f"校验通过：{len(dataset.songs)} 首歌曲")


if __name__ == "__main__":
    main()
