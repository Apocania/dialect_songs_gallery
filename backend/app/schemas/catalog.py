from pydantic import BaseModel, ConfigDict


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RecordingSummary(ORMModel):
    id: str
    title: str
    performer: str
    duration_ms: int
    is_demo: bool


class SongOut(ORMModel):
    id: str
    title: str
    dialect: str
    summary: str
    is_demo: bool
    recordings: list[RecordingSummary]


class SongPage(BaseModel):
    items: list[SongOut]
    total: int
    limit: int
    offset: int


class SyllableOut(ORMModel):
    id: str
    position: int
    text: str
    start_ms: int
    end_ms: int
    pronunciation: str | None
    annotation_status: str


class LineOut(ORMModel):
    id: str
    position: int
    text: str
    translation: str
    start_ms: int
    end_ms: int
    syllables: list[SyllableOut]


class RecordingOut(RecordingSummary):
    song_id: str
    source_label: str
    audio_url: str
    lines: list[LineOut]
