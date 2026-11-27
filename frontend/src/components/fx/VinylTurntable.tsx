import { Disc3 } from 'lucide-react';
import { TiltedCard } from './ExhibitMotion';
import { Spectrum } from './Spectrum';
import { usePlayer } from '../../audio/PlayerProvider';
import type { ExhibitSong } from '../../content/types';
export function VinylTurntable({ song }: { song: ExhibitSong }) {
  const { playing, recording } = usePlayer();
  return (
    <TiltedCard className="turntable">
      <div
        className="platter"
        aria-hidden="true"
        data-playing={playing && recording?.song_id === song.id}
      >
        <div className="record-disc">
          <div
            className="record-label"
            style={{ backgroundImage: 'url("' + (song.hero.mobile || song.hero.src) + '")' }}
          >
            <i />
          </div>
        </div>
        <Spectrum radial count={64} color={song.secondaryAccent || song.accent} songId={song.id} />
        <div className="tonearm">
          <i />
        </div>
      </div>
      <div className="deck-label">
        <Disc3 size={15} />
        {song.artist}
        <span>{song.dialect} / 原声</span>
      </div>
    </TiltedCard>
  );
}
