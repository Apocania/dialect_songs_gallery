import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { ExhibitSong, Video } from '../content/types';
import { Art, ChapterLinks, PageHeading, Reveal } from './shared';
function videoLabel(video: Video) {
  if (video.kind !== 'local')
    return video.kind === 'youtube' ? 'YouTube · 外链' : '哔哩哔哩 · 外链';
  if (video.id === 'gd-tv-live') return '广东卫视 4K';
  if (video.id === 'xu-peiyong-cover') return '民间翻唱';
  return video.id === 'wang-yinuo-local' ? '本地原唱 · H.264' : '本地影像';
}
function VideoPlayer({ video }: { video: Video }) {
  const [started, setStarted] = useState(false);
  const owner = useRef({});
  const localVideo = useRef<HTMLVideoElement>(null);
  const claimAudio = () =>
    window.dispatchEvent(new CustomEvent('mujica:pause-audio', { detail: owner.current }));
  useEffect(() => {
    const pause = (event: Event) => {
      if ((event as CustomEvent).detail === owner.current) return;
      localVideo.current?.pause();
      if (video.kind !== 'local') setStarted(false);
    };
    window.addEventListener('mujica:pause-audio', pause);
    return () => window.removeEventListener('mujica:pause-audio', pause);
  }, [video.kind]);
  const embed =
    video.kind === 'bilibili'
      ? `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(video.embedId)}&autoplay=0&high_quality=1`
      : video.kind === 'youtube'
        ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.embedId)}?autoplay=0`
        : null;
  return (
    <div className="video-frame">
      <div
        aria-hidden="true"
        className="cinema-glow"
        style={{ backgroundImage: 'url("' + video.poster.src + '")' }}
      />
      {!started ? (
        <button
          className="video-poster"
          aria-label={`加载视频：${video.title}`}
          onClick={() => {
            claimAudio();
            setStarted(true);
          }}
        >
          <Art art={video.poster} />
          <span className="video-play">
            <Play size={24} />
          </span>
          <span className="video-load">点击加载视频</span>
        </button>
      ) : video.kind === 'local' ? (
        <video
          ref={localVideo}
          controls
          playsInline
          autoPlay
          preload="metadata"
          src={video.url}
          poster={video.poster.src}
          onPlay={claimAudio}
        />
      ) : (
        <iframe
          title={video.title}
          src={embed!}
          allow="fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}
export default function Materials({ song }: { song: ExhibitSong }) {
  const [selected, setSelected] = useState(song.videos[0]?.id);
  const video = song.videos.find((v) => v.id === selected);
  return (
    <>
      <PageHeading song={song} id="materials" />
      <section className="container materials-body">
        <Reveal>
          <div className="section-label">
            <h2>影像剧场</h2>
            <span>{song.videos.length} 份影像资料</span>
          </div>
          {video ? (
            <>
              <VideoPlayer key={video.id} video={video} />
              <div className="video-caption">
                <div>
                  <h2>{video.title}</h2>
                  <p>
                    {video.creator} · {video.date}
                  </p>
                </div>
                <a href={video.url} target="_blank" rel="noreferrer" className="text-link">
                  打开原始资料 ↗
                </a>
              </div>
              <p className="video-description">{video.description}</p>
              <p className="small-note">
                {video.kind === 'local'
                  ? '站内原片，可全屏观看。'
                  : '此影像由原平台提供，播放器加载失败时可打开原始资料。'}
              </p>
            </>
          ) : (
            <div className="empty-state">这首歌的影像资料正在整理。</div>
          )}
        </Reveal>
        <div className="video-grid">
          {song.videos.map((v, i) => (
            <Reveal key={v.id} delay={i * 0.08}>
              <button
                className="video-choice"
                aria-pressed={selected === v.id}
                onClick={() => setSelected(v.id)}
              >
                <div>
                  <Art art={v.poster} />
                  <span className={'media-type type-' + v.kind}>{videoLabel(v)}</span>
                </div>
                <h3>{v.title}</h3>
                <p>{v.creator}</p>
                {selected === v.id && <i className="border-beam" aria-hidden="true" />}
              </button>
            </Reveal>
          ))}
        </div>
        <ChapterLinks song={song} current="materials" />
      </section>
    </>
  );
}
