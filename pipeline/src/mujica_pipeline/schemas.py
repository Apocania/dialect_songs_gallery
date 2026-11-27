"""Import contract shared by the offline pipeline and database importer."""

from pathlib import PurePosixPath

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SyllableData(StrictModel):
    id: str = Field(min_length=1, max_length=80)
    position: int = Field(ge=1)
    text: str = Field(min_length=1, max_length=40)
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)
    pronunciation: str | None = None
    annotation_status: str = "unreviewed"

    @model_validator(mode="after")
    def check_interval(self):
        if self.end_ms <= self.start_ms:
            raise ValueError("音节结束时间必须晚于开始时间")
        return self


class LineData(StrictModel):
    id: str = Field(min_length=1, max_length=80)
    position: int = Field(ge=1)
    text: str = Field(min_length=1)
    translation: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)
    syllables: list[SyllableData] = Field(min_length=1)

    @model_validator(mode="after")
    def check_alignment(self):
        if self.end_ms <= self.start_ms:
            raise ValueError("歌词结束时间必须晚于开始时间")
        if [s.position for s in self.syllables] != list(range(1, len(self.syllables) + 1)):
            raise ValueError("音节顺序必须从 1 连续编号")
        if "".join(s.text for s in self.syllables) != self.text:
            raise ValueError("音节文本拼接必须与歌词原文一致；本版使用精确匹配")
        last = self.start_ms
        for s in self.syllables:
            if s.start_ms < last or s.end_ms > self.end_ms:
                raise ValueError("音节不能重叠或超出所属歌词范围")
            last = s.end_ms
        return self


class RecordingData(StrictModel):
    id: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1)
    performer: str
    source_label: str
    is_demo: bool
    duration_ms: int = Field(gt=0)
    audio_path: str
    lines: list[LineData] = Field(min_length=1)

    @model_validator(mode="after")
    def check_recording(self):
        path = PurePosixPath(self.audio_path)
        if path.is_absolute() or ".." in path.parts or "\\" in self.audio_path or not path.parts:
            raise ValueError("音频必须使用媒体目录内的相对路径")
        if [line.position for line in self.lines] != list(range(1, len(self.lines) + 1)):
            raise ValueError("句序必须从 1 连续编号")
        last = 0
        for line in self.lines:
            if line.start_ms < last or line.end_ms > self.duration_ms:
                raise ValueError("歌词不能重叠或超出录音时长")
            last = line.end_ms
        return self


class SongData(StrictModel):
    id: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1)
    dialect: str
    summary: str
    is_demo: bool
    recordings: list[RecordingData] = Field(min_length=1)


class Dataset(StrictModel):
    schema_version: int = Field(default=1, ge=1, le=1)
    songs: list[SongData] = Field(min_length=1)

    @model_validator(mode="after")
    def unique_ids(self):
        groups = {
            "歌曲": [s.id for s in self.songs],
            "版本": [r.id for s in self.songs for r in s.recordings],
            "歌词": [line.id for s in self.songs for r in s.recordings for line in r.lines],
            "音节": [
                u.id
                for s in self.songs
                for r in s.recordings
                for line in r.lines
                for u in line.syllables
            ],
        }
        for label, ids in groups.items():
            if len(ids) != len(set(ids)):
                raise ValueError(f"{label}编号重复")
        return self
