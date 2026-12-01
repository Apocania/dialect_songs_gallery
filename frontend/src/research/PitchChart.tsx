import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { scaleLinear, scaleBand } from 'd3-scale';
import { line } from 'd3-shape';
import { axisBottom } from 'd3-axis';
import { select } from 'd3-selection';
import { AudioLines } from 'lucide-react';
import { CharacterReading } from './CharacterReading';
import type { PitchPoint } from '../content/types';
import { normalizePitchToMidi } from './audio';
import {
  summarizeMelody,
  characterTone,
  toneTrend,
  compareTrends,
  type PitchTake,
  type Column,
  type Interval,
} from './contours';

export type ChartMode = 'lyric' | 'time';
type XY = { x: number; y: number | null };
const path = line<XY>()
  .defined((p) => p.y !== null)
  .x((p) => p.x)
  .y((p) => p.y!);
const top = 37,
  bottom = 207,
  height = 305,
  left = 37,
  right = 42;
const y = scaleLinear([0, 1], [bottom, top]).clamp(true);
const none: PitchPoint[] = [];
function CharacterAxis({
  columns,
  scale,
}: {
  columns: Column[];
  scale: ReturnType<typeof scaleBand<number>>;
}) {
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const axis = select(ref.current!);
    axis.call(
      axisBottom(scale)
        .tickSize(0)
        .tickFormat((i) => columns[i].text),
    );
    axis.select('.domain').remove();
    axis.selectAll<SVGTextElement, number>('.tick text').each(function (i) {
      const node = select(this),
        note = columns[i].note;
      node.text('').attr('y', 0).attr('dy', 0);
      node
        .append('tspan')
        .attr('class', 'axis-character')
        .attr('x', 0)
        .attr('y', 23)
        .text(columns[i].text);
      node
        .append('tspan')
        .attr('x', 0)
        .attr('class', 'axis-pronunciation')
        .attr('y', 42)
        .text(note?.pronunciation || '—');
      node
        .append('tspan')
        .attr('class', 'axis-tone')
        .attr('x', 0)
        .attr('y', 59)
        .text(
          note?.sandhi_tone_value
            ? note.tone_value + '→' + note.sandhi_tone_value
            : note?.tone_value || '待核',
        );
    });
  }, [columns, scale]);
  return <g ref={ref} transform={`translate(0,${bottom})`} aria-hidden="true" />;
}

interface Props {
  columns: Column[];
  intervals: (Interval | null)[];
  melody?: PitchTake;
  own?: PitchTake;
  referenceLabel: string;
  official: boolean;
  showOwn: boolean;
  onToggleOwn: () => void;
  mode: ChartMode;
  onMode: (mode: ChartMode) => void;
  offset: number;
  activeColumn: number;
  time: number;
  onSeek: (time: number) => void;
  onSelect: (index: number) => void;
  onAudition: (index: number) => void;
  estimated: boolean;
}
export function PitchChart({
  columns,
  intervals,
  melody,
  own,
  official,
  referenceLabel,
  showOwn,
  onToggleOwn,
  mode,
  onMode,
  offset,
  activeColumn,
  time,
  onSeek,
  onSelect,
  onAudition,
  estimated,
}: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(0);
  const [inspectTime, setInspectTime] = useState<number | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const id = useId();
  const perChar = mode === 'lyric';
  const width = perChar ? Math.max(680, left + columns.length * 51 + 14) : 850;
  const x = useMemo(
    () =>
      scaleBand<number>()
        .domain(columns.map((_, i) => i))
        .range([left, width - right]),
    [columns, width],
  );
  const total = Math.max(1, melody?.duration || 0, (own?.duration || 0) + offset);
  const span = total / zoom;
  const start = pan * (total - span),
    end = start + span;
  const seconds = scaleLinear([start, end], [left, width - right]);
  function pointerTime(node: SVGRectElement, clientX: number) {
    const box = node.getBoundingClientRect();
    return start + span * Math.max(0, Math.min(1, (clientX - box.left) / box.width));
  }
  const notes = melody?.points || none,
    user = own?.points || none;
  const timeReadouts = [{ label: referenceLabel, points: notes, shift: 0 }];
  if (showOwn) timeReadouts.push({ label: '我的录音', points: user, shift: offset });
  const [low, high] = useMemo(() => {
    let min = Infinity,
      max = 0;
    for (const points of [notes, user])
      for (const p of points)
        if (p.hz !== null && p.hz > 0) {
          min = Math.min(min, p.hz);
          max = Math.max(max, p.hz);
        }
    return max ? [min, max] : [65, 550];
  }, [notes, user]);
  const ordinate = (hz: number) => y(normalizePitchToMidi(hz, low, high));
  const summaries = useMemo(
    () => intervals.map((span) => summarizeMelody(notes, span)),
    [intervals, notes],
  );
  const tones = useMemo(() => columns.map((c) => characterTone(c.note)), [columns]);
  const verdicts = columns.map((_, i) =>
    compareTrends(toneTrend(tones[i]), summaries[i].trend, intervals[i]?.annotationNote),
  );
  const bestExample = verdicts.findIndex(
    (v, i) => v.state === 'same' && toneTrend(tones[i]) !== 'level',
  );
  const firstComparable = verdicts.findIndex((v) => v.state !== 'unknown');
  const example = bestExample >= 0 ? bestExample : Math.max(0, firstComparable);
  const inspected = activeColumn >= 0 ? activeColumn : (chosen ?? example);
  const selectColumn = (i: number) => {
    setChosen(i);
    onSelect(i);
  };
  const center = (i: number) => x(i)! + x.bandwidth() / 2;
  const gap = { x: 0, y: null };
  const melodyWords: XY[][] = summaries.map((s, i) => {
    if (s.hz === null) return [];
    const point = { x: center(i), y: ordinate(s.hz) };
    if (s.firstHz === null || s.lastHz === null) return [point];
    const half = x.bandwidth() * 0.32;
    return [
      { x: center(i) - half, y: ordinate(s.firstHz) },
      point,
      { x: center(i) + half, y: ordinate(s.lastHz) },
    ];
  });
  const melodyCurve = perChar
    ? melodyWords.flatMap((points) => [...points, gap])
    : notes
        .filter((p) => p.time >= start && p.time <= end)
        .map((p) => ({ x: seconds(p.time), y: p.hz === null ? null : ordinate(p.hz) }));
  const toneCurves: XY[][] = tones.map((values, i) => {
    const win = intervals[i];
    if (!perChar && (!win || !official)) return [];
    return values.map((v, j) => {
      const fraction = values.length === 1 ? 0.5 : j / (values.length - 1);
      return {
        x: perChar
          ? x(i)! + x.bandwidth() * (0.18 + 0.64 * fraction)
          : seconds(win!.start + fraction * (win!.end - win!.start)),
        y: y(v),
      };
    });
  });
  function bridges(groups: XY[][]) {
    return groups.flatMap((points, i) => {
      const previous = groups[i - 1]?.at(-1);
      return previous && points.length && !columns[i].breakBefore ? [previous, points[0], gap] : [];
    });
  }
  const ownCurve: XY[] = [];
  if (!perChar) {
    for (const p of user) {
      const t = p.time + offset;
      if (t >= start && t <= end)
        ownCurve.push({ x: seconds(t), y: p.hz === null ? null : ordinate(p.hz) });
    }
  } else {
    const windows = own?.starts?.length
      ? own.starts.map((start, i) => ({ start, end: own.starts?.[i + 1] ?? own.duration }))
      : intervals;
    let j = 0;
    for (const p of user) {
      const t = p.time + (own?.starts?.length ? 0 : offset);
      while (j < windows.length && (!windows[j] || t >= windows[j]!.end)) j++;
      const win = windows[j];
      if (!win || t < win.start || j >= columns.length) {
        ownCurve.push({ x: 0, y: null });
        continue;
      }
      ownCurve.push({
        x: x(j)! + (x.bandwidth() * (t - win.start)) / (win.end - win.start),
        y: p.hz === null ? null : ordinate(p.hz),
      });
    }
  }
  const displayOwn = showOwn && ownCurve.some((p) => p.y !== null);
  const measured = melodyCurve.some((p) => p.y !== null);
  const selected = perChar && hover !== null ? columns[hover] : undefined;
  const timeColumn =
    !perChar && official && inspectTime !== null
      ? intervals.findIndex((win) => win && inspectTime >= win.start && inspectTime < win.end)
      : -1;
  const tip = selected?.note;
  const choose = (next: ChartMode) => {
    setHover(null);
    setInspectTime(null);
    onMode(next);
  };
  function keyboard(e: KeyboardEvent<SVGRectElement>, i: number) {
    if (e.key === 'Escape') {
      setHover(null);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectColumn(i);
      return;
    }
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) {
      e.preventDefault();
      e.currentTarget.ownerSVGElement
        ?.querySelector<SVGRectElement>(`[data-column="${i + step}"]`)
        ?.focus();
    }
  }
  return (
    <section className="pitch-panel tonal-panel" aria-label="依字行腔工作台">
      <div className="pitch-controls">
        <div className="segmented" role="group" aria-label="图表横轴">
          <button aria-pressed={perChar} onClick={() => choose('lyric')}>
            逐字对照
          </button>
          <button aria-pressed={!perChar} onClick={() => choose('time')}>
            片段时间
          </button>
        </div>
        {!perChar && (melody || own) && (
          <label className="time-zoom">
            缩放
            <input
              aria-label="曲线缩放"
              type="range"
              min="1"
              max="4"
              step=".5"
              value={zoom}
              onChange={(e) => {
                setZoom(Number(e.target.value));
                setInspectTime(null);
              }}
            />
          </label>
        )}
        {own && (
          <label className="trace-switch">
            <input
              type="checkbox"
              checked={showOwn}
              aria-label="显示录音轨迹"
              onChange={onToggleOwn}
            />
            显示我的录音
          </label>
        )}
      </div>
      <div className="pitch-legend">
        {(perChar || (official && intervals.some(Boolean))) && (
          <span>
            <i className="tone-swatch" />
            字调 · 五度调值
          </span>
        )}
        {melody && (
          <span>
            <i className="melody-swatch" />
            {referenceLabel}
            {estimated && official ? '（估计）' : ''} ·{' '}
            {perChar ? '字内走势与中位音高' : '连续采样'}
          </span>
        )}
        {own && showOwn && (
          <span>
            <i className="own-swatch" />
            我的录音
          </span>
        )}
        <small>{perChar ? '一字一格' : '时间（秒）'}</small>
      </div>
      <div className="plot-scroll" data-lenis-prevent-horizontal="">
        <div className="pitch-svg" style={{ minWidth: perChar ? width : 500 }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="group"
            aria-label="字调、旋律与我的录音"
            onPointerLeave={() => {
              setHover(null);
              setInspectTime(null);
            }}
            onPointerCancel={() => {
              setHover(null);
              setInspectTime(null);
            }}
          >
            <defs>
              <clipPath id={id + '-plot'}>
                <rect
                  x={left - 2}
                  y={top - 4}
                  width={width - left - right + 4}
                  height={bottom - top + 8}
                />
              </clipPath>
            </defs>
            <text className="tone-axis-label" x={left} y="17">
              {perChar || official ? '字调 · 度' : ''}
            </text>
            {(measured || displayOwn) && (
              <text className="hz-axis-label" x={width - 5} y="17" textAnchor="end">
                音高 · Hz
              </text>
            )}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="var(--plot-grid,#31404a)"
                  strokeDasharray="3 6"
                />
                {(perChar || official) && (
                  <text x={left - 9} y={y(t) + 4} textAnchor="end">
                    {1 + t * 4}
                  </text>
                )}
                {(measured || displayOwn) && (low !== high || t === 0.5) && (
                  <text className="hz-tick" x={width - right + 6} y={y(t) + 4}>
                    {Math.round(low * (high / low) ** t)}
                  </text>
                )}
              </g>
            ))}
            {perChar &&
              columns.map((c, i) => {
                const agreement = official ? verdicts[i].state : 'unknown';
                const start = x(i)!,
                  bw = x.bandwidth();
                return (
                  <g key={i} data-agreement={agreement}>
                    <rect
                      x={start}
                      y={top}
                      width={bw}
                      height={bottom - top}
                      fill={
                        agreement === 'same'
                          ? 'var(--plot-agree-bg,#00f0b510)'
                          : agreement === 'opposite'
                            ? 'var(--plot-disagree-bg,#ff4d3d10)'
                            : 'transparent'
                      }
                    />
                    <line
                      x1={start}
                      x2={start}
                      y1={top}
                      y2={bottom + 64}
                      stroke={
                        c.breakBefore ? 'var(--plot-break,#86939a)' : 'var(--plot-grid,#263440)'
                      }
                      strokeDasharray={c.breakBefore ? '4 3' : undefined}
                    />
                    {official && (
                      <text
                        className={'verdict-text ' + agreement}
                        x={center(i)}
                        y={bottom + 80}
                        textAnchor="middle"
                      >
                        {verdicts[i].label}
                      </text>
                    )}
                  </g>
                );
              })}
            <g clipPath={`url(#${id}-plot)`}>
              {perChar && (
                <>
                  <path className="tone-bridge" d={path(bridges(toneCurves)) || ''} />
                  <path className="melody-bridge" d={path(bridges(melodyWords)) || ''} />
                </>
              )}
              {toneCurves.map((points, i) =>
                points.length === 1 ? (
                  <circle key={i} className="tone-point" cx={points[0].x} cy={points[0].y!} r={3} />
                ) : points.length > 1 ? (
                  <path key={i} className="tone-line" d={path(points) || ''} />
                ) : null,
              )}
            </g>
            {measured && <path className="melody-line" d={path(melodyCurve) || ''} />}
            {measured &&
              perChar &&
              summaries.map((s, i) =>
                s.hz !== null ? (
                  <circle
                    className="melody-point"
                    key={i}
                    cx={center(i)}
                    cy={ordinate(s.hz)}
                    r="3.3"
                  />
                ) : null,
              )}
            {displayOwn && <path className="own-line" d={path(ownCurve) || ''} />}
            {perChar ? (
              <CharacterAxis columns={columns} scale={x} />
            ) : (
              seconds.ticks(8).map((t) => (
                <text key={t} x={seconds(t)} y={bottom + 24} textAnchor="middle">
                  {t.toFixed(1)}s
                </text>
              ))
            )}
            {!perChar && official && (
              <g className="time-words" aria-label="逐字演唱时间区间">
                {intervals.map((win, i) => {
                  if (!win || win.end <= start || win.start >= end) return null;
                  const a = seconds(Math.max(start, win.start));
                  const b = seconds(Math.min(end, win.end));
                  return (
                    <g
                      key={i}
                      data-time-column={i}
                      data-active={time >= win.start && time < win.end}
                    >
                      <title>
                        {columns[i].text} · {win.start.toFixed(2)}–{win.end.toFixed(2)} 秒
                      </title>
                      <path d={`M${a},${bottom + 39}v-4H${b}v4`} />
                      {b - a >= 17 && (
                        <text x={(a + b) / 2} y={bottom + 56} textAnchor="middle">
                          {columns[i].text}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}
            {perChar && columns[inspected] && (
              <rect
                className="play-column"
                x={x(inspected)}
                y={top}
                width={x.bandwidth()}
                height={bottom + 61 - top}
                fill="var(--plot-active-bg,#00f0b50c)"
                stroke="var(--plot-active-line,#4b8c7d)"
                pointerEvents="none"
              />
            )}
            {!perChar && time >= start && time <= end && (
              <line
                x1={seconds(time)}
                x2={seconds(time)}
                y1={top}
                y2={bottom}
                stroke="var(--plot-cursor,#b3c1c6)"
              >
                <title>播放位置</title>
              </line>
            )}
            {!perChar && (melody || own) && (
              <rect
                x={left}
                y={top}
                width={width - right - left}
                height={bottom - top}
                fill="transparent"
                role="slider"
                tabIndex={0}
                aria-label="片段定位"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={Math.max(0, Math.min(time, total))}
                aria-valuetext={time.toFixed(2) + ' 秒'}
                onPointerMove={(e) => setInspectTime(pointerTime(e.currentTarget, e.clientX))}
                onClick={(e) => onSeek(pointerTime(e.currentTarget, e.clientX))}
                onBlur={() => setInspectTime(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setInspectTime(null);
                    return;
                  }
                  const step = e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0;
                  if (step) {
                    e.preventDefault();
                    onSeek(Math.min(end, Math.max(start, time + step)));
                  }
                }}
              />
            )}
            {perChar &&
              columns.map((c, i) => (
                <rect
                  key={i}
                  x={x(i)}
                  y={top}
                  width={x.bandwidth()}
                  height={bottom + 61 - top}
                  fill="transparent"
                  data-column={i}
                  tabIndex={0}
                  role="button"
                  aria-label={`第${i + 1}字 ${c.text} · ${c.note?.pronunciation || '待核'}`}
                  aria-describedby={i === hover ? id + '-tip' : undefined}
                  onPointerMove={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => {
                    setHover(i);
                    selectColumn(i);
                  }}
                  onKeyDown={(e) => keyboard(e, i)}
                />
              ))}
          </svg>
          {!perChar && inspectTime !== null && (melody || own) && (
            <div
              role="tooltip"
              className="pitch-tooltip"
              style={{
                left: `clamp(4px, ${(seconds(inspectTime) / width) * 100}% - 58px, 100% - 146px)`,
                top: 7,
              }}
            >
              {timeColumn >= 0 && `第${timeColumn + 1}字 ${columns[timeColumn].text} · `}
              {inspectTime.toFixed(2)} 秒
              {timeReadouts.map(({ label, points, shift }) => {
                if (!points.length) return null;
                const t = inspectTime - shift;
                const nearest = points.reduce((a, b) =>
                  Math.abs(a.time - t) <= Math.abs(b.time - t) ? a : b,
                );
                const hz =
                  t >= points[0].time && t <= points[points.length - 1].time ? nearest.hz : null;
                return (
                  <div key={label}>
                    {label} · {hz === null ? '无音高' : hz.toFixed(0) + ' Hz'}
                  </div>
                );
              })}
            </div>
          )}
          {selected && hover !== null && (
            <div
              className="pitch-tooltip"
              id={id + '-tip'}
              role="tooltip"
              style={{
                left: `clamp(4px, ${(center(hover) / width) * 100}% - 58px, 100% - 146px)`,
                top: 7,
              }}
            >
              {selected.text} · {tip?.pronunciation || '注音待核'}
              <br />
              {tip?.tone_value
                ? `${tip.tone_class} ${tip.tone_value}${tip.sandhi_tone_value ? ' → ' + tip.sandhi_tone_value : ''}`
                : '调值待核'}
              {summaries[hover]?.hz != null && ' · ' + summaries[hover].hz!.toFixed(0) + ' Hz'}
            </div>
          )}
        </div>
      </div>
      {perChar && official && columns[inspected] && (
        <CharacterReading
          column={columns[inspected]}
          index={inspected}
          span={intervals[inspected]}
          reading={summaries[inspected]}
          ordinate={(hz) => normalizePitchToMidi(hz, low, high)}
          onListen={() => onAudition(inspected)}
        />
      )}
      {perChar && official && (
        <p className="plot-key">
          绿格里的字，字调和歌声走向相同。红格里两者走向不同。灰格下写着缘由，点字就能细听。
        </p>
      )}
      {!perChar && zoom > 1 && (
        <label className="chart-pan">
          移动视窗
          <input
            aria-label="移动曲线视窗"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={pan}
            onChange={(e) => {
              setPan(Number(e.target.value));
              setInspectTime(null);
            }}
          />
        </label>
      )}
      {!measured && (
        <p className="chart-empty">
          <AudioLines size={16} />
          {perChar
            ? '这句还没有逐字旋律。可以在下方导入录音，按时间听。'
            : melody
              ? '这一段没有测到稳定的音高。'
              : '在下方导入一段录音，就能查看音高。'}
        </p>
      )}
    </section>
  );
}
