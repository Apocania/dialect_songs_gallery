import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { useContent } from '../content/ContentProvider';
import { usePlayer } from './PlayerProvider';
import { Spectrum } from '../components/fx/Spectrum';
import { clock } from './ListenButton';
export function PlayerBar() {
  const player = usePlayer();
  const { songs } = useContent();
  if (!player.recording) return null;
  const song = songs.find((s) => s.id === player.recording!.song_id);
  return (
    <section
      className="player-bar"
      aria-label="全站音频播放器"
      data-playing={player.playing}
      style={
        {
          '--accent': song?.accent,
          borderColor: song?.secondaryAccent && song.secondaryAccent + '55',
        } as CSSProperties
      }
    >
      <div className="player-title">
        {song && <img className="mini-record" src={song.hero.mobile || song.hero.src} alt="" />}
        <div>
          <Link to={'/songs/' + encodeURIComponent(player.recording.song_id)}>
            {player.recording.title}
          </Link>
          <small>
            {player.recording.is_demo ? '合成测试音频' : player.recording.performer}
            {player.preview && ' · 5 秒试听'}
          </small>
        </div>
      </div>
      <Spectrum color={song?.secondaryAccent} />
      <button
        className="round-button"
        onClick={() => void player.toggle()}
        aria-label={player.playing ? '暂停' : '播放'}
      >
        {player.playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <span className="time">{clock(player.time)}</span>
      <input
        aria-label="播放进度"
        type="range"
        min="0"
        max={player.duration || 1}
        step=".01"
        value={Math.min(player.time, player.duration || 1)}
        onChange={(e) => player.seek(Number(e.target.value))}
      />
      <span className="time">{clock(player.duration)}</span>
      {player.error && (
        <p className="player-error" role="alert">
          {player.error}
        </p>
      )}
    </section>
  );
}
