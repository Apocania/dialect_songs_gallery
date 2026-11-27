from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Song(Base):
    __tablename__ = "songs"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    dialect: Mapped[str] = mapped_column(String(100), index=True)
    summary: Mapped[str] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(Boolean)
    recordings: Mapped[list["Recording"]] = relationship(
        back_populates="song", order_by="Recording.id"
    )


class Recording(Base):
    __tablename__ = "recordings"
    __table_args__ = (CheckConstraint("duration_ms > 0", name="recording_duration_positive"),)
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    song_id: Mapped[str] = mapped_column(ForeignKey("songs.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    performer: Mapped[str] = mapped_column(String(200))
    source_label: Mapped[str] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(Boolean)
    duration_ms: Mapped[int] = mapped_column(Integer)
    audio_path: Mapped[str] = mapped_column(String(500))
    song: Mapped[Song] = relationship(back_populates="recordings")
    lines: Mapped[list["LyricLine"]] = relationship(
        back_populates="recording", order_by="LyricLine.position"
    )


class LyricLine(Base):
    __tablename__ = "lyric_lines"
    __table_args__ = (
        UniqueConstraint("recording_id", "position", name="line_position_unique"),
        CheckConstraint("position > 0 AND start_ms >= 0 AND end_ms > start_ms", name="line_bounds"),
    )
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    recording_id: Mapped[str] = mapped_column(ForeignKey("recordings.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text)
    translation: Mapped[str] = mapped_column(Text)
    start_ms: Mapped[int] = mapped_column(Integer)
    end_ms: Mapped[int] = mapped_column(Integer)
    recording: Mapped[Recording] = relationship(back_populates="lines")
    syllables: Mapped[list["Syllable"]] = relationship(
        back_populates="line", order_by="Syllable.position"
    )


class Syllable(Base):
    __tablename__ = "syllables"
    __table_args__ = (
        UniqueConstraint("line_id", "position", name="syllable_position_unique"),
        CheckConstraint(
            "position > 0 AND start_ms >= 0 AND end_ms > start_ms", name="syllable_bounds"
        ),
    )
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    line_id: Mapped[str] = mapped_column(ForeignKey("lyric_lines.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(String(40))
    start_ms: Mapped[int] = mapped_column(Integer)
    end_ms: Mapped[int] = mapped_column(Integer)
    pronunciation: Mapped[str | None] = mapped_column(String(200), nullable=True)
    annotation_status: Mapped[str] = mapped_column(String(40))
    line: Mapped[LyricLine] = relationship(back_populates="syllables")
