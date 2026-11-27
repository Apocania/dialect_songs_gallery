"""Initial catalog with recording-specific lyric and syllable alignment."""

import sqlalchemy as sa
from alembic import op

revision = "0001_catalog"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "songs",
        sa.Column("id", sa.String(80), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("dialect", sa.String(100), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
    )
    op.create_index("ix_songs_dialect", "songs", ["dialect"])
    op.create_table(
        "recordings",
        sa.Column("id", sa.String(80), primary_key=True),
        sa.Column("song_id", sa.String(80), sa.ForeignKey("songs.id"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("performer", sa.String(200), nullable=False),
        sa.Column("source_label", sa.Text(), nullable=False),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=False),
        sa.Column("audio_path", sa.String(500), nullable=False),
        sa.CheckConstraint("duration_ms > 0", name="recording_duration_positive"),
    )
    op.create_index("ix_recordings_song_id", "recordings", ["song_id"])
    op.create_table(
        "lyric_lines",
        sa.Column("id", sa.String(80), primary_key=True),
        sa.Column("recording_id", sa.String(80), sa.ForeignKey("recordings.id"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("translation", sa.Text(), nullable=False),
        sa.Column("start_ms", sa.Integer(), nullable=False),
        sa.Column("end_ms", sa.Integer(), nullable=False),
        sa.UniqueConstraint("recording_id", "position", name="line_position_unique"),
        sa.CheckConstraint(
            "position > 0 AND start_ms >= 0 AND end_ms > start_ms", name="line_bounds"
        ),
    )
    op.create_index("ix_lyric_lines_recording_id", "lyric_lines", ["recording_id"])
    op.create_table(
        "syllables",
        sa.Column("id", sa.String(80), primary_key=True),
        sa.Column("line_id", sa.String(80), sa.ForeignKey("lyric_lines.id"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("text", sa.String(40), nullable=False),
        sa.Column("start_ms", sa.Integer(), nullable=False),
        sa.Column("end_ms", sa.Integer(), nullable=False),
        sa.Column("pronunciation", sa.String(200)),
        sa.Column("annotation_status", sa.String(40), nullable=False),
        sa.UniqueConstraint("line_id", "position", name="syllable_position_unique"),
        sa.CheckConstraint(
            "position > 0 AND start_ms >= 0 AND end_ms > start_ms", name="syllable_bounds"
        ),
    )
    op.create_index("ix_syllables_line_id", "syllables", ["line_id"])


def downgrade():
    for table in ["syllables", "lyric_lines", "recordings", "songs"]:
        op.drop_table(table)
