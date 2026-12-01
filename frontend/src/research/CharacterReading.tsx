import { Play } from 'lucide-react';
import { line } from 'd3-shape';
import type { Column, Interval, summarizeMelody } from './contours';
import { characterTone, toneTrend, trendLabel, compareTrends } from './contours';

type Point = { x: number; y: number | null };
const trace = line<Point>()
  .defined((p) => p.y !== null)
  .x((p) => p.x)
  .y((p) => p.y!);
export function CharacterReading({
  column,
  index,
  span,
  reading,
  ordinate,
  onListen,
}: {
  column: Column;
  index: number;
  span: Interval | null;
  reading: ReturnType<typeof summarizeMelody>;
  ordinate: (hz: number) => number;
  onListen: () => void;
}) {
  const tone = characterTone(column.note),
    direction = toneTrend(tone);
  const result = compareTrends(direction, reading.trend, span?.annotationNote);
  const tones = tone.map((v, i) => ({
    x: tone.length === 1 ? 130 : 12 + (236 * i) / (tone.length - 1),
    y: 61 - 50 * v,
  }));
  const sample = span
    ? reading.frames.map((p) => ({
        x: 12 + (236 * (p.time - span.start)) / (span.end - span.start),
        y: p.hz === null ? null : 61 - 50 * ordinate(p.hz),
      }))
    : [];
  return (
    <section className="character-reading" aria-label="选中字的声调与演唱">
      <div className="reading-char">
        <small>第 {index + 1} 字</small>
        <strong>{column.text}</strong>
        <span>{column.note?.pronunciation}</span>
      </div>
      <div className="reading-values">
        <div className="reading-result" data-result={result.state}>
          {result.label}
        </div>
        <p>
          <i className="reading-dot tone" />
          字调 {column.note?.sandhi_tone_value || column.note?.tone_value || '待核'} ·{' '}
          {trendLabel[direction]}
          {column.note?.sandhi_tone_value && '（本调 ' + column.note.tone_value + '）'}
        </p>
        <p>
          <i className="reading-dot sung" />
          演唱{' '}
          {reading.firstHz !== null && reading.lastHz !== null
            ? Math.round(reading.firstHz) +
              ' → ' +
              Math.round(reading.lastHz) +
              ' Hz · ' +
              trendLabel[reading.trend]
            : reading.hz !== null
              ? '中位音高 ' + Math.round(reading.hz) + ' Hz'
              : '这个字没有测到稳定音高'}
        </p>
        {span?.annotationNote && <p className="reading-variant">{span.annotationNote}</p>}
      </div>
      <svg
        className="reading-plot"
        viewBox="0 0 260 80"
        role="img"
        aria-label={column.text + '的字头到字尾音高'}
      >
        {[11, 36, 61].map((y) => (
          <line
            key={y}
            x1="12"
            x2="248"
            y1={y}
            y2={y}
            stroke="var(--plot-grid,#34414a)"
            strokeDasharray="2 5"
          />
        ))}
        {tones.length === 1 ? (
          <circle cx="130" cy={tones[0].y} r="3" fill="var(--plot-tone,#ffb020)" />
        ) : (
          <path className="tone-line" d={trace(tones) || ''} />
        )}
        <path className="reading-pitch" d={trace(sample) || ''} />
        {sample
          .filter((p) => p.y !== null)
          .map((p) => (
            <circle key={p.x} cx={p.x} cy={p.y!} r="1.6" fill="var(--plot-melody,#ff7967)" />
          ))}
        <text x="12" y="77">
          字头
        </text>
        <text x="248" y="77" textAnchor="end">
          字尾
        </text>
      </svg>
      {span && (
        <button
          className="audition-word"
          onClick={onListen}
          aria-label={'试听第' + (index + 1) + '字 ' + column.text}
        >
          <Play size={15} /> 听这个字
          <small>
            {span.start.toFixed(2)}–{span.end.toFixed(2)} 秒
          </small>
        </button>
      )}
    </section>
  );
}
