export interface RecordingSummary {
  id: string;
  title: string;
  performer: string;
  duration_ms: number;
  is_demo: boolean;
}
export interface Song {
  id: string;
  title: string;
  dialect: string;
  summary: string;
  is_demo: boolean;
  recordings: RecordingSummary[];
}
export interface SongPage {
  items: Song[];
  total: number;
  limit: number;
  offset: number;
}
export interface Syllable {
  id: string;
  position: number;
  text: string;
  start_ms: number;
  end_ms: number;
  pronunciation: string | null;
  annotation_status: string;
}
export interface LyricLine {
  id: string;
  position: number;
  text: string;
  translation: string;
  start_ms: number;
  end_ms: number;
  syllables: Syllable[];
}
export interface Recording extends RecordingSummary {
  song_id: string;
  source_label: string;
  audio_url: string;
  lines: LyricLine[];
}
