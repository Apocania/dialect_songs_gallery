import { Link } from 'react-router-dom';
import { MapPin, Disc3 } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { ExhibitSong } from '../content/types';
import { Art, Arrow, Breadcrumb, Reveal } from './shared';
import { ListenButton } from '../audio/ListenButton';
import { VinylTurntable } from '../components/fx/VinylTurntable';
import { AcousticLines } from '../components/fx/AcousticLines';
import { LyricNotes } from './LyricNotes';
export function Song({ song }: { song: ExhibitSong }) {
  const modules = song.modules.filter((m) => m.enabled);
  const local = song.videos.filter((v) => v.kind === 'local');
  return (
    <div className="song-stage">
      <header className="song-hero">
        <Art className="hero-picture" art={song.hero} priority />
        <div className="song-wash" aria-hidden="true" />
        <div className="container">
          <Breadcrumb song={song} />
          <div className="song-hero-layout">
            <Reveal className="song-intro">
              <p className="hero-kicker">
                <Disc3 size={17} />
                {song.dialect} · {song.artist}
              </p>
              <h1>
                {song.title}
                <span className="seal" aria-hidden="true">
                  原声
                </span>
              </h1>
              <p className="song-location">
                <MapPin size={15} />
                {song.location}
              </p>
              <p className="song-summary">{song.summary}</p>
              <div className="hero-actions">
                {song.audio ? (
                  <ListenButton song={song} label="播放这首歌" />
                ) : (
                  modules.some((m) => m.id === 'materials') && (
                    <Link className="pill outlined" to={'/songs/' + song.id + '/materials'}>
                      观看原始影像 <Arrow />
                    </Link>
                  )
                )}
                {modules.length > 0 && (
                  <a className="text-link" href="#chapters">
                    浏览章节 ↓
                  </a>
                )}
              </div>
            </Reveal>
            <VinylTurntable song={song} />
          </div>
        </div>
      </header>
      <LyricNotes song={song} />
      <section id="chapters" className="chapters-section container">
        <div className="section-intro">
          <h2>走进这首歌</h2>
          <p>{modules.length} 个章节</p>
        </div>
        <div className="chapter-cards">
          {modules.map((m, i) => (
            <Reveal key={m.id} className={'chapter-card-wrap card-' + m.id} delay={i * 0.06}>
              <Link
                className={'chapter-card variant-' + m.variant}
                to={'/songs/' + song.id + '/' + m.id}
                style={{ '--card-color': m.color } as CSSProperties}
              >
                <Art art={m.image} />
                <div className="card-tint" />
                {m.id === 'materials' && (
                  <div className="filmstrip" aria-hidden="true">
                    {local.slice(0, 3).map((v) => (
                      <Art key={v.id} art={v.poster} />
                    ))}
                  </div>
                )}
                {m.id === 'background' && <div className="envelope-fold" aria-hidden="true" />}
                {m.variant === 'graphic' && <AcousticLines />}
                <div className="chapter-card-copy">
                  <span className="chapter-number">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{m.title}</h3>
                  <p>
                    {m.id === 'materials'
                      ? local.length +
                        ' 段本地影像 · ' +
                        (song.videos.length - local.length) +
                        ' 个外链存档'
                      : m.subtitle}
                  </p>
                  <span className="round-arrow">
                    <Arrow diagonal />
                  </span>
                </div>
                <i className="border-beam" aria-hidden="true" />
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}
