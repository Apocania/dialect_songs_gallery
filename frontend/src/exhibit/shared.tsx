import { motion } from 'motion/react';
import { motionDuration, motionEase, useSiteMotion } from '../app/motion';
import { Link } from 'react-router-dom';
import type { CSSProperties, ReactNode } from 'react';
import type { Artwork, ExhibitSong } from '../content/types';

export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const { reduced, scale } = useSiteMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: reduced ? 0 : motionDuration.reveal * scale,
        delay: reduced ? 0 : delay * scale,
        ease: motionEase,
      }}
    >
      {children}
    </motion.div>
  );
}
export function Art({
  art,
  className = '',
  priority = false,
}: {
  art: Artwork;
  className?: string;
  priority?: boolean;
}) {
  return (
    <picture className={className}>
      <source media="(max-width: 640px)" srcSet={art.mobile || art.src} />
      <img
        src={art.src}
        alt={art.alt}
        style={{ objectPosition: art.position }}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
      />
    </picture>
  );
}
export function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <span aria-hidden="true" className="arrow">
      {diagonal ? '↗' : '→'}
    </span>
  );
}
export function Breadcrumb({ song, current }: { song: ExhibitSong; current?: string }) {
  return (
    <nav className="breadcrumb" aria-label="面包屑">
      <Link to="/">首页</Link>
      <span>/</span>
      {current ? (
        <>
          <Link to={`/songs/${song.id}`}>{song.title}</Link>
          <span>/</span>
          <span>{current}</span>
        </>
      ) : (
        <span>{song.title}</span>
      )}
    </nav>
  );
}
export function ChapterLinks({ song, current }: { song: ExhibitSong; current?: string }) {
  return (
    <nav className="chapter-links" aria-label="歌曲章节">
      {song.modules
        .filter((m) => m.enabled)
        .map((m, i) => (
          <Link
            key={m.id}
            to={`/songs/${song.id}/${m.id}`}
            aria-current={current === m.id ? 'page' : undefined}
          >
            <small>0{i + 1}</small>
            {m.title}
            <Arrow />
          </Link>
        ))}
    </nav>
  );
}
export function PageHeading({ song, id }: { song: ExhibitSong; id: string }) {
  const m = song.modules.find((m) => m.id === id)!;
  return (
    <header
      className={`chapter-hero chapter-${id}`}
      style={
        {
          '--chapter-color': `var(--theme-accent,${m.color})`,
          '--song-accent': `var(--theme-accent,${song.accent})`,
          '--accent-secondary': `var(--theme-tone,${song.secondaryAccent || '#ffb020'})`,
        } as CSSProperties
      }
    >
      <Art art={m.image} />
      <div className="chapter-wash" />
      <div className="container">
        <Breadcrumb song={song} current={m.title} />
        <Reveal>
          <p className="hero-kicker">
            <span className="kicker-rule" />
            {song.dialect} · {song.artist}
          </p>
          <h1>
            {m.title}
            <span aria-hidden="true" className="seal">
              乡音
            </span>
          </h1>
          <p className="chapter-subtitle">{m.subtitle}</p>
        </Reveal>
      </div>
    </header>
  );
}
