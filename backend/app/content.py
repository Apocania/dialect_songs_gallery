"""Validated, file-backed exhibition content; the database catalog is its projection."""

import json
import math
import re
import unicodedata
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

ROOT = Path(__file__).resolve().parents[2]
CONTENT_PATH = ROOT / "frontend/public/content/catalog.json"
PUBLIC_ROOT = ROOT / "frontend/public"


def safe_url(value: str) -> str:
    if not value:
        return value
    if value.startswith("/") and not value.startswith("//"):
        if ".." in value or "\\" in value or "%" in value:
            raise ValueError("资源路径不能包含上级路径、反斜杠或编码字符")
        return value
    parsed = urlsplit(value)
    if parsed.scheme != "https" or not parsed.netloc or parsed.username:
        raise ValueError("使用站内绝对路径或 HTTPS 链接")
    return value


URL = Annotated[str, AfterValidator(safe_url)]
Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]
ID = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9-]{0,79}$")]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, serialize_by_alias=True)


class Artwork(Model):
    src: URL
    mobile: URL
    alt: str
    position: Annotated[str, Field(pattern=r"^\d{1,3}% \d{1,3}%$")]
    credit: str

    @model_validator(mode="after")
    def position_range(self):
        if any(int(v[:-1]) > 100 for v in self.position.split()):
            raise ValueError("裁切焦点应在 0% 到 100% 之间")
        return self


class Theme(Model):
    accent: Color
    background: Color
    surface: Color = "#0e1522"
    paper: Color
    font: Literal["serif", "sans"]
    motion: Literal["full", "reduced"]
    motionScale: float = Field(default=1, ge=0.5, le=2)


class Site(Model):
    page_copy: dict[str, str] = Field(alias="copy", default_factory=dict)
    name: str = Field(min_length=1)
    english: str
    tagline: str
    intro: str
    hero: Artwork
    theme: Theme


class Region(Model):
    id: ID
    name: str
    label: str
    coordinates: tuple[float, float]
    color: Color


class Module(Model):
    id: Literal["materials", "background", "research"]
    title: str
    subtitle: str
    label: str
    enabled: bool
    variant: Literal["image", "graphic"]
    image: Artwork
    color: Color


class Source(Model):
    id: ID
    title: str
    url: URL
    note: str


class Video(Model):
    id: ID
    title: str
    creator: str
    date: str
    kind: Literal["bilibili", "youtube", "local"]
    url: URL
    embedId: str
    description: str
    poster: Artwork

    @model_validator(mode="after")
    def embed_id(self):
        if self.kind == "bilibili" and not re.fullmatch(r"BV[a-zA-Z0-9]{10}", self.embedId):
            raise ValueError("哔哩哔哩视频须填写完整 BV 编号")
        if self.kind == "youtube" and not re.fullmatch(r"[a-zA-Z0-9_-]{11}", self.embedId):
            raise ValueError("YouTube 视频编号应为 11 位")
        return self


class Section(Model):
    id: ID
    eyebrow: str
    title: str
    text: str
    image: Artwork | None
    gallery: list[Artwork] = Field(default_factory=list)
    sourceIds: list[str]


class Point(Model):
    time: float = Field(ge=0)
    hz: float | None = Field(default=None, gt=0, le=20000)


class Track(Model):
    id: ID
    label: str
    kind: Literal["speech", "singing"]
    url: URL
    duration: float = Field(gt=0, le=45)
    points: list[Point] = Field(max_length=10000)
    source: str = Field(min_length=1)

    @model_validator(mode="after")
    def ordered_points(self):
        previous = -1.0
        if not self.url:
            raise ValueError("研究轨道必须有音频路径")
        for point in self.points:
            if point.time <= previous or point.time > self.duration:
                raise ValueError("音高时间必须严格递增且不能超过片段时长")
            previous = point.time
        return self


class Syllable(Model):
    text: str = Field(min_length=1)
    start: float = Field(ge=0)
    end: float = Field(gt=0)
    speechStart: float = Field(ge=0)
    speechEnd: float = Field(gt=0)


class LyricNote(Model):
    id: ID
    phrase: str = Field(min_length=1)
    pronunciation: str = Field(min_length=1)
    meaning: str = Field(min_length=1)
    note: str = ""


def lyric_letters(value: str) -> str:
    return "".join(
        c for c in value if not c.isspace() and not unicodedata.category(c).startswith("P")
    )


class Research(Model):
    status: Literal["ready", "awaiting-materials"]
    note: str
    tracks: list[Track] = Field(max_length=2)
    syllables: list[Syllable]

    @model_validator(mode="after")
    def alignment(self):
        kinds = {track.kind for track in self.tracks}
        if len(kinds) != len(self.tracks):
            raise ValueError("每种研究轨道只能有一条")
        if self.status == "ready" and (kinds != {"speech", "singing"} or not self.syllables):
            raise ValueError("ready 状态需要朗读、演唱两轨与音节标注")
        lengths = {track.kind: track.duration for track in self.tracks}
        ends = [0.0, 0.0]
        for unit in self.syllables:
            if kinds != {"speech", "singing"}:
                raise ValueError("音节对齐需要两轨音频")
            for i, (a, b, kind) in enumerate(
                [
                    (unit.start, unit.end, "singing"),
                    (unit.speechStart, unit.speechEnd, "speech"),
                ]
            ):
                if a < ends[i] or b <= a or b > lengths[kind]:
                    raise ValueError("音节区间必须有序、不重叠并位于对应录音内")
                ends[i] = b
        return self


class Audio(Model):
    url: URL
    duration: float = Field(gt=0)
    source: str


class SongContent(Model):
    id: ID
    title: str = Field(min_length=1)
    romanization: str
    artist: str
    dialect: str
    regionId: str
    location: str
    coordinates: tuple[float, float]
    summary: str
    eyebrow: str
    hero: Artwork
    accent: Color
    secondaryAccent: Color = "#ffb020"
    lyric: str
    lyricNotes: list[LyricNote] = Field(default_factory=list)
    audio: Audio | None
    modules: list[Module]
    videos: list[Video]
    background: list[Section]
    sources: list[Source]
    research: Research

    @model_validator(mode="after")
    def references(self):
        for items in [
            self.lyricNotes,
            self.modules,
            self.videos,
            self.background,
            self.sources,
            self.research.tracks,
        ]:
            ids = [item.id for item in items]
            if len(set(ids)) != len(ids):
                raise ValueError("同一列表中的编号不能重复")
        ids = {source.id for source in self.sources}
        if any(ref not in ids for section in self.background for ref in section.sourceIds):
            raise ValueError("背景文章引用了不存在的资料来源")
        letters = lyric_letters(self.lyric)
        for note in self.lyricNotes:
            phrase = lyric_letters(note.phrase)
            if not phrase or phrase not in letters:
                raise ValueError(f"歌词注释 {note.id} 的原词「{note.phrase}」未出现在研究歌词中")
        if self.research.syllables:
            if lyric_letters("".join(s.text for s in self.research.syllables)) != letters:
                raise ValueError("音节文字必须完整覆盖研究歌词")
        return self


class Credit(Model):
    title: str
    url: URL
    license: str
    licenseUrl: URL
    note: str


class CatalogContent(Model):
    schemaVersion: Literal[1]
    site: Site
    regions: list[Region]
    songs: list[SongContent]
    credits: list[Credit]

    @model_validator(mode="after")
    def consistency(self):
        for items in [self.songs, self.regions]:
            ids = [item.id for item in items]
            if len(ids) != len(set(ids)):
                raise ValueError("歌曲或语言区域编号重复")
        regions = {r.id for r in self.regions}
        for song in self.songs:
            if song.regionId not in regions:
                raise ValueError(f"歌曲 {song.id} 的语言区域不存在")
        for item in [*self.songs, *self.regions]:
            lon, lat = item.coordinates
            if not math.isfinite(lon + lat) or not -180 <= lon <= 180 or not -90 <= lat <= 90:
                raise ValueError("坐标不合法")
        return self


def validate_content(data: dict, check_files: bool = True) -> CatalogContent:
    content = CatalogContent.model_validate(data)
    if check_files:

        def check(value):
            if isinstance(value, dict):
                for key, item in value.items():
                    if (
                        key in {"src", "mobile", "url"}
                        and isinstance(item, str)
                        and item.startswith("/")
                    ):
                        if item.startswith("/assets/"):
                            target = (PUBLIC_ROOT / item.lstrip("/")).resolve()
                            if not target.is_relative_to(PUBLIC_ROOT) or not target.is_file():
                                raise ValueError(f"资源不存在：{item}")
                        elif item.startswith("/media/"):
                            from app.core.config import settings

                            if not (settings.media_root / item.removeprefix("/media/")).is_file():
                                raise ValueError(f"媒体不存在：{item}")
                        else:
                            raise ValueError("素材路径应位于 /assets/ 或 /media/ 下")
                    check(item)
            elif isinstance(value, list):
                for item in value:
                    check(item)

        check(content.model_dump())
    return content


def load_content() -> CatalogContent:
    return validate_content(json.loads(CONTENT_PATH.read_text(encoding="utf-8")))
