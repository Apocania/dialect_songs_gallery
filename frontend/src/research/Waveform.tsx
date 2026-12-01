import { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
function waveColors(color: string, label: string) {
  if (window.mujicaTheme.getSnapshot() === 'dark')
    return {
      waveColor: ['#00f0b5', '#00f0b5', '#ff5e4d', '#ff5e4d'],
      progressColor: color,
      cursorColor: '#ffb020',
    };
  const progressColor = label.includes('我的录音')
    ? '#17645A'
    : color === '#ff4d3d'
      ? '#9E4938'
      : '#295970';
  return { waveColor: '#506774', progressColor, cursorColor: '#765419' };
}
export function Waveform({
  url,
  label,
  color = '#00f0b5',
  onTime,
  onPlay,
  seekToken,
  audition,
  startAt = 0,
  loopEnd,
}: {
  url: string;
  label: string;
  color?: string;
  onTime?: (t: number) => void;
  onPlay?: () => void;
  seekToken?: number;
  audition?: { start: number; end: number };
  startAt?: number;
  loopEnd?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const wave = useRef<WaveSurfer | null>(null);
  const auditionEnd = useRef<number | undefined>(undefined);
  const callback = useRef(onTime);
  callback.current = onTime;
  const playCallback = useRef(onPlay);
  playCallback.current = onPlay;
  const bounds = useRef({ startAt, loopEnd });
  bounds.current = { startAt, loopEnd };
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [rate, setRate] = useState(1);
  useEffect(() => {
    if (!container.current) return;
    setReady(false);
    setError('');
    setPlaying(false);
    const ws = WaveSurfer.create({
      container: container.current,
      url,
      height: 64,
      ...waveColors(color, label),
      barWidth: 2,
      barGap: 2,
      normalize: true,
    });
    wave.current = ws;
    ws.on('ready', () => {
      setReady(true);
      ws.setTime(bounds.current.startAt);
    });
    ws.on('play', () => {
      playCallback.current?.();
      window.dispatchEvent(new CustomEvent('mujica:pause-audio', { detail: ws }));
      setPlaying(true);
    });
    ws.on('pause', () => setPlaying(false));
    ws.on('finish', () => {
      setPlaying(false);
      const b = bounds.current;
      if (b.loopEnd !== undefined) {
        ws.setTime(b.startAt);
        void ws.play().catch(() => setError('无法播放此片段。'));
      }
    });
    ws.on('interaction', (t) => {
      auditionEnd.current = undefined;
      callback.current?.(t);
    });
    ws.on('timeupdate', (t) => {
      if (!ws.isPlaying()) return;
      // Keep the last frame of a bounded audition inside its selected syllable.
      const end = auditionEnd.current;
      callback.current?.(end === undefined ? t : Math.min(t, end - 0.001));
      const b = bounds.current;
      if (b.loopEnd !== undefined && t >= b.loopEnd) ws.setTime(b.startAt);
    });
    ws.on('error', () => setError('音频无法加载。请检查文件或换一段录音。'));
    const pause = (e: Event) => {
      if ((e as CustomEvent).detail !== ws) ws.pause();
    };
    window.addEventListener('mujica:pause-audio', pause);
    return () => {
      window.removeEventListener('mujica:pause-audio', pause);
      ws.destroy();
      wave.current = null;
    };
  }, [url]);
  useEffect(() => {
    const paint = () => wave.current?.setOptions(waveColors(color, label));
    paint();
    return window.mujicaTheme.subscribe(paint);
  }, [url, color, label]);
  useEffect(() => {
    if (ready) {
      if (auditionEnd.current !== undefined) wave.current?.pause();
      auditionEnd.current = undefined;
      wave.current?.setTime(startAt);
    }
  }, [startAt, ready, seekToken]);
  useEffect(() => {
    if (ready && audition) {
      auditionEnd.current = audition.end;
      void wave.current
        ?.play(audition.start, audition.end)
        .catch(() => setError('无法回放选中的字。'));
    }
  }, [audition, ready]);
  useEffect(() => wave.current?.setPlaybackRate(rate, true), [rate, url, ready]);
  return (
    <div className="waveform">
      <div className="waveform-heading">
        <span>{label}</span>
        <label>
          速度{' '}
          <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>
            <option value={0.75}>0.75×</option>
            <option value={1}>1×</option>
            <option value={1.25}>1.25×</option>
          </select>
        </label>
      </div>
      <div ref={container} />
      <div className="waveform-controls">
        <button
          disabled={!ready || !!error}
          onClick={() => {
            const w = wave.current;
            auditionEnd.current = undefined;
            if (w?.isPlaying()) w.pause();
            else void w?.play().catch(() => setError('播放失败，请再次点击。'));
          }}
        >
          {playing ? '暂停' : '播放'} · {label}
        </button>
        {!ready && !error && <span role="status">正在载入音频…</span>}
        {error && <span role="alert">{error}</span>}
      </div>
    </div>
  );
}
