import { useEffect, useId, useMemo, useState } from 'react';
import type { ResearchTrack, Syllable } from '../content/types';
import { ActivePill } from '../components/fx/ExhibitMotion';

const emptySyllables: Syllable[] = [];
function trackColor(track: Pick<ResearchTrack, 'id' | 'kind'>) {
  if (track.id === 'reference') return '#00f0b5';
  return track.kind === 'speech' ? '#00f0b5' : '#ff5e4d';
}
const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export function PitchChart({
  tracks,
  syllables = emptySyllables,
  time = 0,
  onSeek,
  offset = 0,
  cursorKind = 'singing',
}: {
  tracks: ResearchTrack[];
  syllables?: Syllable[];
  time?: number;
  onSeek?: (time: number) => void;
  offset?: number;
  cursorKind?: 'speech' | 'singing';
}) {
  const chartId = useId();
  const [overlay, setOverlay] = useState(false);
  const [axis, setAxis] = useState('time');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(0);
  const [hover, setHover] = useState<{ x: number; y: number; label: string } | null>(null);
  useEffect(() => {
    setHover(null);
  }, [tracks, axis, overlay, zoom, pan, offset, syllables]);
  const duration = Math.max(1, ...tracks.map((t) => t.duration));
  const count = Math.max(1, syllables.length);
  const end = axis === 'syllable' ? count : duration;
  const span = end / zoom;
  const start = pan * (end - span);
  const width = 900,
    left = 60,
    right = 875;
  const rowHeight = 140;
  const height = overlay ? 210 : Math.max(2, tracks.length) * rowHeight + 60;
  const values = tracks.flatMap((t) =>
    t.points.filter((p) => p.hz !== null).map((p) => 12 * Math.log2(p.hz! / 440) + 69),
  );
  const min = values.length ? Math.floor(Math.min(...values) / 6) * 6 : 36;
  const max = values.length ? Math.ceil(Math.max(...values) / 6) * 6 + 6 : 84;
  function xValue(t: ResearchTrack, seconds: number, index: number) {
    if (axis === 'time') return seconds + (index === 1 ? offset : 0);
    const i = syllables.findIndex(
      (s) =>
        seconds >= (t.kind === 'speech' ? s.speechStart : s.start) &&
        seconds <= (t.kind === 'speech' ? s.speechEnd : s.end),
    );
    if (i < 0) return null;
    const s = syllables[i];
    const a = t.kind === 'speech' ? s.speechStart : s.start,
      b = t.kind === 'speech' ? s.speechEnd : s.end;
    return i + (seconds - a) / (b - a);
  }
  const x = (v: number) => left + ((v - start) / span) * (right - left);
  const y = (hz: number, row: number) =>
    40 + row * rowHeight + (1 - (12 * Math.log2(hz / 440) + 69 - min) / (max - min)) * 100;
  const curves = useMemo(
    () =>
      tracks.map((track, index) => {
        const row = overlay ? 0 : index;
        const segments: string[][] = [];
        let segment: string[] = [];
        for (const p of track.points) {
          const v = xValue(track, p.time, index);
          if (p.hz === null || v === null || v < start || v > start + span) {
            segment = [];
            continue;
          }
          if (!segment.length) segments.push(segment);
          segment.push(x(v).toFixed(2) + ',' + y(p.hz, row).toFixed(2));
        }
        const baseline = 140 + row * rowHeight;
        return {
          line: segments.map((points) => 'M' + points.join(' L')).join(' '),
          areas: segments.map(
            (points) =>
              points.join(' ') +
              ' ' +
              points.at(-1)!.split(',')[0] +
              ',' +
              baseline +
              ' ' +
              points[0].split(',')[0] +
              ',' +
              baseline,
          ),
        };
      }),
    [tracks, axis, overlay, zoom, pan, offset, syllables, min, max],
  );
  const cursorTrack = tracks.find((t) => t.kind === cursorKind) || tracks[0];
  const cursorValue = cursorTrack ? xValue(cursorTrack, time, 0) : null;
  return (
    <div className="pitch-panel">
      <div className="chart-toolbar">
        <div className="segmented" role="group" aria-label="曲线布局">
          <button aria-pressed={!overlay} onClick={() => setOverlay(false)}>
            {!overlay && <ActivePill id={chartId + '-layout'} />}
            <span>分轨</span>
          </button>
          <button aria-pressed={overlay} onClick={() => setOverlay(true)}>
            {overlay && <ActivePill id={chartId + '-layout'} />}
            <span>叠合</span>
          </button>
        </div>
        <label>
          横轴{' '}
          <select
            aria-label="横轴"
            value={axis}
            onChange={(e) => {
              setAxis(e.target.value);
              setPan(0);
            }}
          >
            <option value="time">实际时间</option>
            <option value="syllable" disabled={!syllables.length}>
              音节对齐
            </option>
          </select>
        </label>
        <label>
          缩放{' '}
          <input
            aria-label="曲线缩放"
            type="range"
            min="1"
            max="4"
            step=".5"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="pitch-legend">
        {(tracks.length
          ? tracks
          : [
              { id: 'pending-speech', label: '自然朗读', kind: 'speech' as const },
              { id: 'pending-sing', label: '演唱旋律', kind: 'singing' as const },
            ]
        ).map((t) => (
          <span key={t.id}>
            <i style={{ background: trackColor(t) }} />
            {t.label}
          </span>
        ))}
        <small>音高 / MIDI 半音</small>
      </div>
      <div className="pitch-svg">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="朗读与演唱音高对比图"
          onPointerLeave={() => setHover(null)}
          onPointerCancel={() => setHover(null)}
        >
          <defs>
            <filter id={chartId + '-glow'} x="-8%" y="-18%" width="116%" height="136%">
              <feGaussianBlur stdDeviation="2.2" />
              <feMerge>
                <feMergeNode />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            {tracks.map((track, i) => (
              <linearGradient
                key={track.id}
                id={chartId + '-area-' + i}
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop stopColor={trackColor(track)} stopOpacity=".24" />
                <stop offset="1" stopColor={trackColor(track)} stopOpacity=".02" />
              </linearGradient>
            ))}
          </defs>
          {Array.from({ length: overlay ? 1 : Math.max(2, tracks.length) }, (_, row) => (
            <g key={row}>
              {Array.from({ length: 5 }, (_, i) => {
                const value = min + ((max - min) * i) / 4;
                const yy = 40 + row * rowHeight + 100 * (1 - i / 4);
                return (
                  <g key={i}>
                    <line
                      x1={left}
                      x2={right}
                      y1={yy}
                      y2={yy}
                      stroke="#334155"
                      strokeDasharray="3 5"
                    />
                    <text x="48" y={yy + 4} textAnchor="end">
                      {value.toFixed(0)}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}
          {Array.from({ length: 7 }, (_, i) => {
            const value = start + (span * i) / 6;
            return (
              <text key={i} x={x(value)} y={height - 16} textAnchor="middle">
                {value.toFixed(1)}
                {axis === 'time' ? 's' : ''}
              </text>
            );
          })}
          {curves.map((curve, i) => (
            <g key={tracks[i].id}>
              {curve.areas.map((points, j) => (
                <polygon key={j} points={points} fill={`url(#${chartId}-area-${i})`} />
              ))}
              <path
                d={curve.line}
                fill="none"
                stroke={trackColor(tracks[i])}
                strokeWidth="2.3"
                filter={`url(#${chartId}-glow)`}
              />
            </g>
          ))}
          {tracks.length > 0 &&
            cursorValue !== null &&
            cursorValue >= start &&
            cursorValue <= start + span && (
              <line
                x1={x(cursorValue!)}
                x2={x(cursorValue!)}
                y1="24"
                y2={height - 35}
                stroke="#ffb020"
                strokeWidth="1.3"
              />
            )}
          <rect
            x={left}
            y="25"
            width={right - left}
            height={height - 60}
            fill="transparent"
            onPointerLeave={() => setHover(null)}
            onPointerCancel={() => setHover(null)}
            onPointerMove={(e) => {
              if (e.pointerType === 'touch' || !tracks.length) return;
              const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
              const xx = ((e.clientX - box.left) / box.width) * width;
              const v = start + ((xx - left) / (right - left)) * span;
              const yy = ((e.clientY - box.top) / box.height) * height;
              const row = Math.max(
                0,
                Math.min(tracks.length - 1, Math.floor((yy - 20) / rowHeight)),
              );
              let label = axis === 'time' ? v.toFixed(2) + ' 秒' : '音节 ' + (Math.floor(v) + 1);
              let closest = Infinity,
                detail = '未检出音高';
              tracks.forEach((track, i) => {
                if (!overlay && i !== row) return;
                let nearest: ResearchTrack['points'][number] | undefined,
                  distance = Infinity;
                for (const point of track.points) {
                  const coordinate = xValue(track, point.time, i);
                  if (coordinate === null) continue;
                  const dx = Math.abs(coordinate - v);
                  if (dx < distance) {
                    distance = dx;
                    nearest = point;
                  }
                }
                if (!nearest?.hz) return;
                const dy = Math.abs(yy - y(nearest.hz, overlay ? 0 : i));
                if (dy >= closest) return;
                closest = dy;
                const midi = 69 + 12 * Math.log2(nearest.hz / 440),
                  n = Math.round(midi);
                const name = noteNames[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
                detail =
                  nearest.time.toFixed(2) +
                  's · ' +
                  name +
                  ' · ' +
                  nearest.hz.toFixed(0) +
                  ' Hz · MIDI ' +
                  midi.toFixed(1);
              });
              setHover({ x: xx, y: yy, label: label + '｜' + detail });
            }}
            onClick={(e) => {
              if (axis !== 'time') return;
              const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
              onSeek?.(
                Math.max(
                  0,
                  start +
                    ((((e.clientX - box.left) / box.width) * width - left) / (right - left)) * span,
                ),
              );
            }}
          />
          {hover && (
            <line
              pointerEvents="none"
              x1={hover.x}
              x2={hover.x}
              y1="24"
              y2={height - 35}
              stroke="#00f0b5"
              strokeDasharray="4 3"
            />
          )}
        </svg>
        {hover && (
          <div
            className="pitch-tooltip"
            style={{
              left: `clamp(8px,${(hover.x / width) * 100}% - 6rem, 100% - 14rem)`,
              top: `clamp(6px,${(hover.y / height) * 100}% - 3.5rem, 100% - 3rem)`,
            }}
          >
            {hover.label}
          </div>
        )}
        {!tracks.length && (
          <div className="chart-empty">
            <span>◌</span>
            <strong>等待真实声音，留下真实的轨迹。</strong>
            <p>同句朗读与演唱材料接入后，曲线将在这里相遇。</p>
          </div>
        )}
      </div>
      {zoom > 1 && (
        <label className="chart-pan">
          移动视窗
          <input
            aria-label="移动曲线视窗"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={pan}
            onChange={(e) => setPan(Number(e.target.value))}
          />
        </label>
      )}
      <p className="small-note">
        {axis === 'syllable'
          ? '音节视图按各自标注区间归一化，不表示真实时长。'
          : '时间以各轨片段起点计。'}{' '}
        无声或不可靠片段留空；音高差异不等于发音准确度。
      </p>
    </div>
  );
}
