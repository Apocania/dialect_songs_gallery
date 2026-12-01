import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  AudioLines,
  MapPin,
  Disc3,
  Timer,
  Film,
  BookOpen,
  Headphones,
} from 'lucide-react';
import SonicShaderBg from '../components/fx/SonicShaderBg';
import { useSiteMotion } from '../app/motion';
import { useContent } from '../content/ContentProvider';
import { Art, Arrow, Reveal } from './shared';
import { SplitText, TiltedCard, Marquee } from '../components/fx/ExhibitMotion';
import { Spectrum } from '../components/fx/Spectrum';
import { ListenButton, clock } from '../audio/ListenButton';
import type { Artwork, ExhibitSong } from '../content/types';
const Atlas = lazy(() => import('./Atlas'));

function CoverCollage({ song, landscape }: { song: ExhibitSong; landscape: Artwork }) {
  const print = song.modules.find((m) => m.id === 'background')?.image;
  return (
    <TiltedCard className="cover-collage">
      <div className="cover-orbit" aria-hidden="true" />
      <div className="landscape-print">
        <Art art={landscape} priority />
      </div>
      {print && (
        <div className="postage-print">
          <Art art={print} priority />
        </div>
      )}
      <Link className="album-print" to={'/songs/' + song.id} aria-label={'走进' + song.title}>
        <div className="sleeve-header">
          <AudioLines size={15} />
          <span>{song.dialect}声音档案</span>
          <Disc3 size={13} />
        </div>
        <Art art={song.hero} priority />
        <div className="sleeve-caption">
          <strong>{song.title}</strong>
          <span>{song.artist}</span>
        </div>
      </Link>
      <div className="signal-slip">
        <div>
          <Headphones size={14} />
          <span>原声选段</span>
          <strong>{song.audio ? clock(song.audio.duration) : '—'}</strong>
        </div>
        <Spectrum count={38} songId={song.id} />
      </div>
    </TiltedCard>
  );
}
export function Home({ archive = false }: { archive?: boolean }) {
  const { site, songs, regions } = useContent();
  const { reduced } = useSiteMotion();
  const first = songs[0];
  const [lead, ...rest] = site.tagline.replace(/[。！]$/, '').split('，');
  const entries = Array.from(
    new Set(first?.lyricNotes?.map((n) => n.phrase + ' · ' + n.pronunciation)),
  );
  return (
    <>
      {!archive && (
        <>
          <section className="home-hero">
            <Art art={site.hero} priority className="hero-picture" />
            {!reduced && <SonicShaderBg />}
            <div className="hero-shade" aria-hidden="true" />
            <div className="container hero-layout">
              <div className="hero-content">
                <p className="hero-kicker">
                  <span className="kicker-rule" />
                  {site.copy.homeEyebrow}
                </p>
                <h1 aria-label={site.tagline}>
                  <SplitText text={lead} />
                  {rest.length > 0 && (
                    <>
                      <br />
                      <em>
                        <SplitText text={rest.join('，')} />
                      </em>
                    </>
                  )}
                  <span className="seal" aria-hidden="true">
                    乡音
                  </span>
                </h1>
                <div className="hero-bottom">
                  <p>{site.intro}</p>
                  <div className="hero-actions">
                    <TiltedCard magnetic>
                      <a className="pill primary" href="#atlas">
                        {site.copy.exploreButton}
                        <Arrow />
                        <i className="border-beam" aria-hidden="true" />
                      </a>
                    </TiltedCard>
                    {first && <ListenButton song={first} />}
                  </div>
                </div>
              </div>
              {first && <CoverCollage song={first} landscape={site.hero} />}
            </div>
            <div className="container hero-caption">
              <span>
                <MapPin size={13} />
                {site.copy.heroCaption}
              </span>
              <a href="#atlas">
                看声音地图 <ArrowDown size={14} />
              </a>
            </div>
          </section>
          <div className="tuning-band" aria-label="乡音词条与语言区域">
            <Marquee
              items={[
                ...entries,
                '胶己人 · ka-kī-nâng',
                '食饭 · sik6 faan6',
                '食朝 · 客家话',
                '食未 · tsia̍h--buē',
                'gwn haeux · 壮语',
              ]}
            />
            <Marquee
              reverse
              items={regions.map(
                (r) =>
                  r.label +
                  '　' +
                  r.coordinates[1].toFixed(2) +
                  '° N / ' +
                  r.coordinates[0].toFixed(2) +
                  '° E',
              )}
            />
          </div>
        </>
      )}
      <section id="atlas" className={'atlas-section ' + (archive ? 'archive-top' : '')}>
        <div className="container">
          <Reveal className="section-intro">
            <div>
              {archive ? <h1>{site.copy.atlasTitle}</h1> : <h2>{site.copy.atlasTitle}</h2>}
              {site.copy.atlasSubtitle && <em>{site.copy.atlasSubtitle}</em>}
              <p>{site.copy.atlasDescription}</p>
            </div>
            <span className="region-count">{regions.length} 个语言区域</span>
          </Reveal>
          <Suspense fallback={<div className="map-loading">正在载入岭南底图…</div>}>
            <Atlas />
          </Suspense>
        </div>
      </section>
      <section className="featured-section container">
        <div className="section-intro">
          <h2>歌曲档案</h2>
          <span className="region-count">已收录 {songs.length} 首</span>
        </div>
        {songs.map((song) => (
          <TiltedCard key={song.id} className="featured-song">
            <Link
              className="featured-art"
              to={'/songs/' + song.id}
              aria-label={'走进' + song.title}
            >
              <Art art={song.hero} />
            </Link>
            <div className="featured-copy">
              <p className="feature-region">
                <MapPin size={14} />
                {song.location}
              </p>
              <h3>{song.title}</h3>
              <p>
                {song.artist} · {song.dialect}
              </p>
              <p>{song.summary}</p>
              <div className="metadata">
                <span>
                  <Timer />
                  {song.audio ? clock(song.audio.duration) : '音轨待收录'}
                </span>
                <span>
                  <Film />
                  {song.videos.length} 段影像
                </span>
                <span>
                  <BookOpen />
                  {song.background.length} 篇故事
                </span>
              </div>
              <div className="hero-actions">
                <Link className="pill outlined" to={'/songs/' + song.id}>
                  走进这首歌 <Arrow />
                </Link>
                <ListenButton song={song} />
              </div>
            </div>
            <i className="border-beam" aria-hidden="true" />
          </TiltedCard>
        ))}
      </section>
      <section className="closing-note container">
        <p>
          {site.copy.closingFirst}
          {site.copy.closingSecond}
          <em>{site.copy.closingEmphasis}</em>
        </p>
        <Link className="text-link" to="/about">
          关于{site.name} <Arrow />
        </Link>
      </section>
    </>
  );
}
