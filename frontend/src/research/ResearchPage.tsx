import { useState } from 'react';
import type { ExhibitSong } from '../content/types';
import { ChapterLinks, PageHeading, Reveal } from '../exhibit/shared';
import { PitchChart } from './PitchChart';
import { Recorder } from './Recorder';
import { Waveform } from './Waveform';
export default function ResearchPage({ song }: { song: ExhibitSong }) {
  const [activeKind, setActiveKind] = useState<'speech' | 'singing'>('singing');
  const [seekToken, setSeekToken] = useState(0);
  const [time, setTime] = useState(0);
  const [seek, setSeek] = useState(0);
  const [loop, setLoop] = useState(false);
  const [selected, setSelected] = useState(-1);
  const tracks = song.research.tracks;
  const singing = tracks.find((t) => t.kind === 'singing');
  const syllables = song.research.syllables;
  return (
    <>
      <PageHeading song={song} id="research" />
      <div className="research-body container">
        <Reveal>
          <div className="section-label">
            <h2>声调与旋律</h2>
            <span>同一句歌词 · 两种声音</span>
          </div>

          <div className="research-lyric">
            {syllables.length ? (
              syllables.map((s, i) => (
                <button
                  key={i}
                  aria-pressed={
                    activeKind === 'singing'
                      ? time >= s.start && time < s.end
                      : time >= s.speechStart && time < s.speechEnd
                  }
                  onClick={() => {
                    setSelected(i);
                    setSeek(s.start);
                    setTime(activeKind === 'speech' ? s.speechStart : s.start);
                    setSeekToken((v) => v + 1);
                  }}
                >
                  {s.text}
                </button>
              ))
            ) : (
              <p>{song.lyric}</p>
            )}
          </div>
          <PitchChart
            tracks={tracks}
            syllables={syllables}
            time={time}
            cursorKind={activeKind}
            onSeek={(t) => {
              setSelected(-1);
              setSeekToken((v) => v + 1);
              setSeek(t);
              setTime(t);
            }}
          />
          {tracks.length > 0 ? (
            <>
              <label className="loop-control">
                <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
                循环{selected >= 0 ? '所选音节' : '整段'}{' '}
                <button
                  onClick={() => {
                    setSelected(-1);
                    setSeek(0);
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
                      seekToken={seekToken}
                      onTime={(v) => {
                        if (t.kind === activeKind) setTime(v);
                      }}
                      startAt={
                        selected >= 0
                          ? t.kind === 'speech'
                            ? syllables[selected].speechStart
                            : syllables[selected].start
                          : Math.min(seek, t.duration)
                      }
                      loopEnd={
                        loop
                          ? selected >= 0
                            ? t.kind === 'speech'
                              ? syllables[selected].speechEnd
                              : syllables[selected].end
                            : t.duration
                          : undefined
                      }
                    />
                    <p className="small-note">来源：{t.source}</p>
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
        </Reveal>
        <Reveal className="recorder-section">
          <div className="section-label">
            <h2>录音工作台</h2>
            <span>本机录制与比对</span>
          </div>
          <Recorder reference={singing} />
        </Reveal>
        <details className="method-note">
          <summary>如何理解这些曲线？</summary>
          <p>
            双轨图比较同一句的自然朗读与演唱音高。纵轴将 Hz 换算为 MIDI 半音（69 对应 440
            Hz），便于显示相对音程。它不等同于五度制调值；本版只接收带来源的实测 Hz 数据。
          </p>
          <p>
            实际时间轴保留拖腔及停顿；音节视图分别按照两轨的人工标注归一化。无声、低可信或缺失的音高不连线。伴奏、噪声和多人演唱可能导致音高估计错误，研究数据需人工复核。
          </p>
        </details>
        <ChapterLinks song={song} current="research" />
      </div>
    </>
  );
}
