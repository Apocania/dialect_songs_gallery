export interface Artwork {
  src: string;
  mobile: string;
  alt: string;
  position: string;
  credit: string;
}
export interface ModuleConfig {
  id: 'materials' | 'background' | 'research';
  title: string;
  subtitle: string;
  label: string;
  enabled: boolean;
  variant: 'image' | 'graphic';
  image: Artwork;
  color: string;
}
export interface Source {
  id: string;
  title: string;
  url: string;
  note: string;
}
export interface Video {
  id: string;
  title: string;
  creator: string;
  date: string;
  kind: 'bilibili' | 'youtube' | 'local';
  url: string;
  embedId: string;
  description: string;
  poster: Artwork;
}
export interface PitchPoint {
  time: number;
  hz: number | null;
}
export interface ResearchTrack {
  id: string;
  label: string;
  kind: 'speech' | 'singing';
  url: string;
  duration: number;
  points: PitchPoint[];
  source: string;
}
export interface Syllable {
  text: string;
  start: number;
  end: number;
  speechStart: number;
  speechEnd: number;
}
export interface LyricNote {
  id: string;
  phrase: string;
  pronunciation: string;
  meaning: string;
  note?: string;
}
export interface ExhibitSong {
  id: string;
  title: string;
  romanization: string;
  artist: string;
  dialect: string;
  regionId: string;
  location: string;
  coordinates: [number, number];
  summary: string;
  eyebrow: string;
  hero: Artwork;
  accent: string;
  secondaryAccent?: string;
  lyric: string;
  lyricNotes?: LyricNote[];
  audio: { url: string; duration: number; source: string } | null;
  modules: ModuleConfig[];
  videos: Video[];
  background: {
    id: string;
    eyebrow: string;
    title: string;
    text: string;
    image: Artwork | null;
    gallery?: Artwork[];
    sourceIds: string[];
  }[];
  sources: Source[];
  research: {
    status: 'ready' | 'awaiting-materials';
    note: string;
    tracks: ResearchTrack[];
    syllables: Syllable[];
  };
}
export interface Catalog {
  schemaVersion: 1;
  site: {
    copy: Record<string, string>;
    name: string;
    english: string;
    tagline: string;
    intro: string;
    hero: Artwork;
    theme: {
      accent: string;
      background: string;
      surface?: string;
      paper: string;
      font: 'serif' | 'sans';
      motion: 'full' | 'reduced';
      motionScale: number;
    };
  };
  regions: {
    id: string;
    name: string;
    label: string;
    coordinates: [number, number];
    color: string;
  }[];
  songs: ExhibitSong[];
  credits: { title: string; url: string; license: string; licenseUrl: string; note: string }[];
}
