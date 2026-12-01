import { useMemo, useState } from 'react';
import { lyricColumns } from '../content/lyric';
import { characterIntervals, type PitchTake } from './contours';
import type { ExhibitSong, ResearchTrack } from '../content/types';
import { ChapterLinks, PageHeading, Reveal } from '../exhibit/shared';
import { PitchChart, type ChartMode } from './PitchChart';
import { Recorder, type LocalTrack } from './Recorder';
import { Waveform } from './Waveform';
export default function ResearchPage({ song }: { song: ExhibitSong }) {
  const [activeKind, setActiveKind] = useState<'speech' | 'singing'>('singing');
  const [seekToken, setSeekToken] = useState(0);
  const [time, setTime] = useState(0);
  const [seek, setSeek] = useState(0);
  const [loop, setLoop] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [audition, setAudition] = useState<{ start: number; end: number }>();
  const tracks = song.research.tracks;
  const singing = tracks.find((t) => t.kind === 'singing');
  const syllables = song.research.syllables;
  const columns = useMemo(() => lyricColumns(song.lyric, song.lyricNotes), [song]);
  const intervals = useMemo(() => characterIntervals(columns, syllables), [columns, syllables]);
  const [custom, setCustom] = useState<ResearchTrack | null>(null);
  const [own, setOwn] = useState<LocalTrack | null>(null);
  const [live, setLive] = useState<PitchTake | null>(null);
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState<ChartMode>('lyric');
  const [showOwn, setShowOwn] = useState(true);
  const aligned = intervals.some(Boolean);
  const useCustomReference = mode === 'time' && !!custom;
  function selectSyllable(index: number) {
    const s = syllables[index];
    if (!s) return;
    setAudition(undefined);
    if (activeKind === 'speech' && s.speechStart == null) setActiveKind('singing');
    setSelected(index);
    setSeek(s.start);
    setTime(activeKind === 'speech' ? (s.speechStart ?? s.start) : s.start);
    setSeekToken((v) => v + 1);
  }
  const activeSyllable = syllables.find((s) =>
    activeKind === 'singing'
      ? time >= s.start && time < s.end
      : s.speechStart != null && s.speechEnd != null && time >= s.speechStart && time < s.speechEnd,
  );
  const activeColumn = activeSyllable
    ? intervals.findIndex((win) => win?.start === activeSyllable.start)
    : -1;
  return (
    <>
      <PageHeading song={song} id="research" />
      <div className="research-body container">
        <Reveal>
          <section id="comparison" aria-label="曲调与字调对照">
            <div className="section-label">
              <h2>依字行腔</h2>
              <span>逐字声调与旋律对照</span>
            </div>

            {singing && <p className="research-source">{song.research.note}</p>}
            <div className="research-lyric">
              {syllables.length ? (
                syllables.map((s, i) => (
                  <button
                    key={i}
                    data-phrase-start={
                      columns.length === syllables.length && columns[i].breakBefore
                    }
                    aria-pressed={
                      activeKind === 'singing'
                        ? time >= s.start && time < s.end
                        : s.speechStart != null &&
                          s.speechEnd != null &&
                          time >= s.speechStart &&
                          time < s.speechEnd
                    }
                    onClick={() => selectSyllable(i)}
                  >
                    {s.text}
                  </button>
                ))
              ) : (
                <p>{song.lyric}</p>
              )}
            </div>
            <PitchChart
              columns={columns}
              intervals={intervals}
              melody={useCustomReference ? custom : singing}
              own={live || own || undefined}
              referenceLabel={useCustomReference ? '本地参考' : '演唱旋律'}
              official={!useCustomReference && !!singing && aligned}
              estimated={song.research.status === 'singing-estimate'}
              onAudition={(i) => {
                const win = intervals[i];
                if (!win) return;
                setActiveKind('singing');
                setTime(win.start);
                setSelected(syllables.findIndex((s) => s.start === win.start));
                setSeek(win.start);
                setLoop(false);
                setSeekToken((v) => v + 1);
                setAudition({ ...win });
              }}
              showOwn={showOwn}
              onToggleOwn={() => setShowOwn((v) => !v)}
              mode={mode}
              onMode={setMode}
              offset={offset}
              activeColumn={activeColumn}
              time={time}
              onSeek={(next) => {
                setAudition(undefined);
                setSelected(-1);
                setSeek(next);
                setTime(next);
                setSeekToken((v) => v + 1);
              }}
              onSelect={(i) => {
                const win = intervals[i];
                if (win) selectSyllable(syllables.findIndex((s) => s.start === win.start));
              }}
            />
            {tracks.length > 0 ? (
              <>
                <label className="loop-control">
                  <input
                    type="checkbox"
                    checked={loop}
                    onChange={(e) => setLoop(e.target.checked)}
                  />
                  循环{selected >= 0 ? '所选音节' : '整段'}{' '}
                  <button
                    onClick={() => {
                      setAudition(undefined);
                      setSelected(-1);
                      setSeek(0);
                      setTime(0);
                      setSeekToken((v) => v + 1);
                    }}
                  >
                    重置片段
                  </button>
                </label>
                <div className="comparison-audio">
                  {tracks.map((t) => (
                    <div key={t.id}>
                      <Waveform
                        url={t.url}
                        label={t.label}
                        color={t.kind === 'speech' ? '#00f0b5' : '#ff4d3d'}
                        onPlay={() => setActiveKind(t.kind)}
                        audition={t.kind === 'singing' ? audition : undefined}
                        seekToken={seekToken}
                        onTime={(v) => {
                          if (t.kind === activeKind) setTime(v);
                        }}
                        startAt={
                          selected >= 0
                            ? t.kind === 'speech'
                              ? (syllables[selected].speechStart ?? undefined)
                              : syllables[selected].start
                            : Math.min(seek, t.duration)
                        }
                        loopEnd={
                          loop
                            ? selected >= 0
                              ? t.kind === 'speech'
                                ? (syllables[selected].speechEnd ?? undefined)
                                : syllables[selected].end
                              : t.duration
                            : undefined
                        }
                      />
                      <p className="small-note">{t.source}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="research-status">
                <span className="live-dot" />
                {song.research.note}
              </p>
            )}
          </section>
        </Reveal>
        <Reveal className="recorder-section">
          <div className="section-label">
            <h2>录音工作台</h2>
          </div>
          <Recorder
            reference={own ? singing : undefined}
            custom={custom}
            own={own}
            offset={offset}
            onOffset={setOffset}
            onReference={(track) => {
              setCustom(track);
              setMode('time');
            }}
            onOwn={(track) => {
              setOwn(track);
              if (track) {
                setShowOwn(true);
                if (!track.starts || (!aligned && !track.starts.length)) setMode('time');
              }
            }}
            onLive={setLive}
            seek={seek}
            seekToken={seekToken}
            onTime={(next) => {
              setActiveKind('singing');
              setTime(next);
            }}
            characters={columns.map((c) => c.text)}
            hasTiming={aligned}
            onRecordingStart={() => {
              setShowOwn(true);
              setMode('lyric');
            }}
          />
        </Reveal>
        <details className="method-note">
          <summary>这两条线怎么看？</summary>
          <p>
            看黄线，读左边的刻度。1 最低，5 最高。比如 53
            从高往低读，就是降调。遇上连读变调，看箭头后面的数。短调只标一个点，两句歌词在逗号处分开。
          </p>
          <p>
            看红线，读右边的赫兹数（Hz）。红点标出这个字的中位音高，粗线的两端标出一段连续歌声开头和结尾的音高。细线连到下一个字。点字可以回听，切到“片段时间”能看整段歌声怎样起伏。
          </p>
          <p>
            图上每个半音的间距相等。判断一个字唱得平、升还是降，取字内最长的一段连续歌声，比较前后各三分之一的中位音高。两端各有至少两个采样点、相差达到
            0.75 个半音，才标出升降。
          </p>
        </details>
        <ChapterLinks song={song} current="research" />
      </div>
    </>
  );
}
