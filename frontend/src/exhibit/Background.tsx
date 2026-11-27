import { useRef, useState } from 'react';
import { useScroll } from 'motion/react';
import { List, ZoomIn } from 'lucide-react';
import type { ExhibitSong, Artwork } from '../content/types';
import { Art, ChapterLinks, PageHeading } from './shared';
import { ArtworkDialog } from '../components/fx/ArtworkDialog';
import { Timeline } from '../components/fx/ExhibitMotion';
export default function Background({ song }: { song: ExhibitSong }) {
  const [view, setView] = useState<{ art: Artwork; origin: HTMLButtonElement } | null>(null);
  const article = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: article,
    offset: ['start center', 'end center'],
  });
  return (
    <>
      <PageHeading song={song} id="background" />
      <div className="paper-reading">
        <div className="reading-layout container">
          <aside className="reading-nav">
            <p>
              <List size={16} />
              章节目录
            </p>
            {song.background.map((s, i) => (
              <a href={'#' + s.id} key={s.id}>
                <small>{String(i + 1).padStart(2, '0')}</small>
                {s.eyebrow.split('/').at(-1)?.trim() || s.title}
              </a>
            ))}
            <a href="#references">资料来源 ↗</a>
          </aside>
          <article className="timeline-article" ref={article}>
            <Timeline progress={scrollYProgress} />
            {song.background.map((s) => {
              const images = [...(s.image ? [s.image] : []), ...(s.gallery || [])].filter(
                (art) => art.src || art.mobile,
              );
              return (
                <section className="story-section" key={s.id} id={s.id}>
                  <p className="story-index">{s.eyebrow}</p>
                  <h2>{s.title}</h2>
                  {s.text.split(/\n\s*\n/).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                  {images.length > 0 && (
                    <div className={'story-gallery' + (images.length > 1 ? ' paired' : '')}>
                      {images.map((art, i) => (
                        <figure key={i}>
                          <button
                            aria-label={'查看原图 · ' + art.alt}
                            onClick={(e) => setView({ art, origin: e.currentTarget })}
                          >
                            <Art art={art} />
                            <span aria-hidden="true">
                              <ZoomIn size={17} />
                            </span>
                          </button>
                          <figcaption>
                            {art.alt}
                            <small>{art.credit}</small>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                  <div className="inline-sources">
                    {s.sourceIds.map((id) => {
                      const source = song.sources.find((src) => src.id === id);
                      return (
                        source && (
                          <a key={id} href={source.url} target="_blank" rel="noreferrer">
                            {source.title} ↗
                          </a>
                        )
                      );
                    })}
                  </div>
                </section>
              );
            })}
            <section id="references" className="references">
              <h2>资料来源</h2>
              {song.sources.map((s, i) => (
                <a key={s.id} href={s.url} target="_blank" rel="noreferrer">
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    {s.title}
                    <small>{s.note}</small>
                  </div>
                  <span>↗</span>
                </a>
              ))}
            </section>
          </article>
        </div>
      </div>
      <div className="container">
        <ChapterLinks song={song} current="background" />
      </div>
      {view && <ArtworkDialog {...view} onClose={() => setView(null)} />}
    </>
  );
}
