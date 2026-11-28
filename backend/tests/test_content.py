import copy
import importlib.util
import json
from pathlib import Path

import pytest
from app.content import CONTENT_PATH, validate_content
from app.models import LyricLine, Recording, Song, Syllable
from app.publish import publish
from pydantic import ValidationError
from sqlalchemy import func, select


@pytest.fixture
def exhibit():
    return json.loads(CONTENT_PATH.read_text())


def test_current_content_and_local_assets(exhibit):
    content = validate_content(exhibit)
    assert [s.id for s in content.songs] == ["lai-qu-da-gong"]
    research = content.songs[0].research
    assert research.status == "singing-estimate"
    (track,) = research.tracks
    assert track.kind == "singing" and any(p.hz for p in track.points)
    assert len(research.syllables) == 18
    assert all(unit.speechStart is None and unit.speechEnd is None for unit in research.syllables)
    assert any(unit.annotationNote for unit in research.syllables)


@pytest.mark.parametrize(
    "path", ["/assets/../../.env", "javascript:alert(1)", "//evil.test/x", "/assets/%2e%2e/secret"]
)
def test_unsafe_resource_paths_rejected(exhibit, path):
    exhibit["site"]["hero"]["src"] = path
    with pytest.raises(ValidationError):
        validate_content(exhibit, check_files=False)


def test_missing_media_and_unknown_reference_rejected(exhibit):
    exhibit["site"]["hero"]["src"] = "/assets/missing.webp"
    with pytest.raises(ValueError, match="不存在"):
        validate_content(exhibit)
    exhibit["songs"][0]["background"][0]["sourceIds"] = ["not-a-source"]
    with pytest.raises(ValidationError, match="不存在"):
        validate_content(exhibit, check_files=False)


def test_missing_analysis_cannot_be_published_as_ready(exhibit):
    exhibit["songs"][0]["research"]["status"] = "ready"
    with pytest.raises(ValidationError, match="两轨"):
        validate_content(exhibit, check_files=False)


def test_alignment_checks_both_tracks_and_text(exhibit):
    song = exhibit["songs"][0]
    song["research"] = {
        "status": "ready",
        "note": "test",
        "tracks": [
            {
                "id": kind,
                "label": kind,
                "kind": kind,
                "url": "/assets/test.wav",
                "duration": 4,
                "points": [{"time": 0.1, "hz": 220}, {"time": 0.2, "hz": None}],
                "source": "test fixture",
            }
            for kind in ["singing", "speech"]
        ],
        "syllables": [
            {"text": song["lyric"], "start": 0, "end": 3, "speechStart": 0, "speechEnd": 2}
        ],
    }
    validate_content(exhibit, check_files=False)
    broken = copy.deepcopy(exhibit)
    broken["songs"][0]["research"]["syllables"][0]["speechEnd"] = 5
    with pytest.raises(ValidationError, match="区间"):
        validate_content(broken, check_files=False)
    song["research"]["syllables"][0]["text"] = "不完整"
    with pytest.raises(ValidationError, match="覆盖"):
        validate_content(exhibit, check_files=False)


def test_publish_replaces_old_catalog_and_saves_recoverable_snapshot(seeded, exhibit, tmp_path):
    backup = publish(seeded, validate_content(exhibit), tmp_path)
    old = json.loads(backup.read_text())
    assert old["songs"][0]["id"] == "demo-song"
    assert old["syllables"]
    assert seeded.scalars(select(Song.id)).all() == ["lai-qu-da-gong"]
    for model in [Recording, LyricLine, Syllable]:
        assert seeded.scalar(select(func.count()).select_from(model)) == 0
    seeded.rollback()
    publish(seeded, validate_content(exhibit), tmp_path)
    assert seeded.scalar(select(func.count()).select_from(Song)) == 1


def test_lyric_notes_and_backward_compatible_galleries(exhibit):
    song = exhibit["songs"][0]
    song["lyricNotes"] = [
        {"id": "phrase", "phrase": "无钱", "pronunciation": "bô-tsînn", "meaning": "没钱"}
    ]
    note = song["lyricNotes"][0]
    note["phrase"] = "无，钱"
    validate_content(exhibit)
    note["phrase"] = "未收录"
    with pytest.raises(ValidationError, match="歌词注释"):
        validate_content(exhibit)
    note["phrase"] = "无钱"
    song["lyricNotes"].append(note.copy())
    with pytest.raises(ValidationError, match="不能重复"):
        validate_content(exhibit)
    del song["lyricNotes"], song["secondaryAccent"]
    for section in song["background"]:
        section.pop("gallery", None)
    legacy = validate_content(exhibit).songs[0]
    assert legacy.lyricNotes == [] and all(not section.gallery for section in legacy.background)


def test_missing_gallery_image_rejected(exhibit):
    section = next(item for item in exhibit["songs"][0]["background"] if item.get("gallery"))
    section["gallery"][0]["src"] = "/assets/missing-letter.webp"
    with pytest.raises(ValueError, match="missing-letter"):
        validate_content(exhibit)


def test_media_upload_rejects_active_content():
    path = Path(__file__).resolve().parents[2] / "scripts/content-studio.py"
    spec = importlib.util.spec_from_file_location("studio_test", path)
    studio = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(studio)
    with pytest.raises(ValueError):
        studio.media_extension(b'<svg onload="alert(1)"></svg>')
    with pytest.raises(ValueError):
        studio.media_extension(b"<html><script>alert(1)</script></html>")
    assert studio.media_extension(b"RIFFxxxxWAVE") == ".wav"


def test_tone_note_order_and_bounds(exhibit):
    notes = exhibit["songs"][0]["lyricNotes"]
    assert notes[0]["phrase"] == notes[9]["phrase"] == "无"
    assert notes[0]["tonal_contour_points"] != notes[9]["tonal_contour_points"]
    notes[0]["tonal_contour_points"] = [1.1]
    with pytest.raises(ValidationError):
        validate_content(exhibit)
    notes[0]["tonal_contour_points"] = [0.1]
    notes.reverse()
    with pytest.raises(ValidationError, match="顺序"):
        validate_content(exhibit)
