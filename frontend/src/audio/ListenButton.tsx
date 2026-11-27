import { AudioLines, Play } from 'lucide-react';
import { usePlayer } from './PlayerProvider';
import { Spectrum } from '../components/fx/Spectrum';
import type { ExhibitSong } from '../content/types';

export function clock(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}
export function ListenButton({
  song,
  label = '原声试听',
  brief = false,
}: {
  song: ExhibitSong;
  label?: string;
  brief?: boolean;
}) {
  const player = usePlayer();
  const audio = song.audio;
  if (!audio) return null;
  const id = song.id + '-main';
  const same = player.recording?.id === id && player.preview === brief;
  const playing = same && player.playing;
  const Symbol = brief ? Play : AudioLines;
  function listen() {
    if (playing || (same && !brief && !player.error)) {
      void player.toggle();
      return;
    }
    void player.playRecording(
      {
        id,
        song_id: song.id,
        title: song.title,
        performer: song.artist,
        duration_ms: audio!.duration * 1000,
        is_demo: false,
        source_label: audio!.source,
        audio_url: audio!.url,
        lines: [],
      },
      0,
      brief ? 5 : undefined,
    );
  }
  return (
    <button
      className={'listen-button' + (playing ? ' playing' : '')}
      onClick={listen}
      aria-pressed={playing}
    >
      {playing ? (
        <Spectrum count={5} songId={song.id} color={song.secondaryAccent} />
      ) : (
        <Symbol size={17} aria-hidden="true" />
      )}
      {playing ? '暂停试听' : label}
    </button>
  );
}
