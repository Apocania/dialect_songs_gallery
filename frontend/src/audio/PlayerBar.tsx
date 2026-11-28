import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, ChevronDown, ChevronUp } from 'lucide-react';
import { useContent } from '../content/ContentProvider';
import { usePlayer } from './PlayerProvider';
import { Spectrum } from '../components/fx/Spectrum';
import { clock } from './ListenButton';
export function PlayerBar() {
  const player = usePlayer();
  const { songs } = useContent();
  const [collapsed, setCollapsed] = useState(false);
  const fold = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (restoreFocus.current) {
      fold.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
    const el = bar.current;
    if (!el || collapsed) return;
    const size = () =>
      document.documentElement.style.setProperty('--player-height', el.offsetHeight + 24 + 'px');
    size();
    const observer = new ResizeObserver(size);
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--player-height');
    };
  }, [collapsed, Boolean(player.recording)]);
  const changeSize = () => {
    restoreFocus.current = true;
    setCollapsed((v) => !v);
  };
  if (!player.recording) return null;
  const song = songs.find((s) => s.id === player.recording!.song_id);
  if (collapsed)
    return (
      <section className="player-mini" aria-label="全站音频播放器" data-playing={player.playing}>
        <button
          className="mini-expand"
          ref={fold}
          aria-expanded={false}
          aria-label="展开播放器"
          title="展开播放器"
          onClick={changeSize}
        >
          {song ? (
            <img className="mini-record" src={song.hero.mobile || song.hero.src} alt="" />
          ) : (
            <ChevronUp />
          )}
        </button>
        <button
          className="mini-transport"
          aria-label={player.playing ? '暂停' : '播放'}
          onClick={() => void player.toggle()}
        >
          {player.playing ? <Pause size={12} /> : <Play size={12} />}
        </button>
        {player.error && (
          <p role="alert" className="mini-error">
            {player.error}
          </p>
        )}
      </section>
    );
  return (
    <section
      ref={bar}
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
      <button
        className="fold-player"
        aria-label="收起播放器"
        aria-expanded={true}
        title="收起播放器"
        ref={fold}
        onClick={changeSize}
      >
        <ChevronDown size={17} />
      </button>
      {player.error && (
        <p className="player-error" role="alert">
          {player.error}
        </p>
      )}
    </section>
  );
}
