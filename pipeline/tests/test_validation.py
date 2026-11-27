import json
from pathlib import Path

import pytest
from mujica_pipeline.schemas import Dataset
from mujica_pipeline.validate import load_dataset
from pydantic import ValidationError

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def dataset():
    return json.loads((ROOT / "tests/fixtures/demo.json").read_text())


def test_valid_dataset():
    assert (
        load_dataset(ROOT / "tests/fixtures/demo.json", ROOT / "tests/fixtures/media")
        .songs[0]
        .is_demo
    )


def test_missing_syllable_is_rejected(dataset):
    dataset["songs"][0]["recordings"][0]["lines"][0]["syllables"].pop()
    with pytest.raises(ValidationError, match="拼接"):
        Dataset.model_validate(dataset)


def test_overlap_is_rejected(dataset):
    dataset["songs"][0]["recordings"][0]["lines"][0]["syllables"][1]["start_ms"] = 100
    with pytest.raises(ValidationError, match="重叠"):
        Dataset.model_validate(dataset)


def test_duplicate_ids_are_rejected(dataset):
    units = dataset["songs"][0]["recordings"][0]["lines"][0]["syllables"]
    units[1]["id"] = units[0]["id"]
    with pytest.raises(ValidationError, match="编号重复"):
        Dataset.model_validate(dataset)


def test_path_traversal_is_rejected(dataset):
    dataset["songs"][0]["recordings"][0]["audio_path"] = "../private.wav"
    with pytest.raises(ValidationError, match="相对路径"):
        Dataset.model_validate(dataset)


def test_wrong_duration_is_rejected(dataset, tmp_path):
    dataset["songs"][0]["recordings"][0]["duration_ms"] = 10000
    path = tmp_path / "wrong.json"
    path.write_text(json.dumps(dataset))
    with pytest.raises(ValueError, match="实际时长"):
        load_dataset(path, ROOT / "tests/fixtures/media")


def test_missing_media_is_rejected(dataset, tmp_path):
    path = tmp_path / "input.json"
    path.write_text(json.dumps(dataset))
    with pytest.raises(ValueError, match="音频不存在"):
        load_dataset(path, tmp_path)
