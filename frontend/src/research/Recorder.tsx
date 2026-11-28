import { useEffect, useRef, useState } from 'react';
import type { PitchPoint, ResearchTrack } from '../content/types';
import { Mic, Square } from 'lucide-react';
import { useSiteMotion } from '../app/motion';
import { analyze } from './audio';
import { Waveform } from './Waveform';
import { monitorPitch } from './livePitch';
import type { PitchTake } from './contours';
export type LocalTrack = ResearchTrack & { starts?: number[] };
interface RecorderProps {
  reference?: ResearchTrack;
  custom: ResearchTrack | null;
  own: LocalTrack | null;
  onReference: (track: ResearchTrack) => void;
  onOwn: (track: LocalTrack | null) => void;
  onLive: (take: PitchTake | null) => void;
  onRecordingStart: () => void;
  onTime: (time: number) => void;
  seek: number;
  seekToken: number;
  characters: string[];
  hasTiming: boolean;
  offset: number;
  onOffset: (value: number) => void;
}
export function Recorder({
  reference,
  custom,
  own,
  onOwn,
  onReference,
  onLive,
  onRecordingStart,
  onTime,
  seek,
  seekToken,
  characters,
  hasTiming,
  offset,
  onOffset,
}: RecorderProps) {
  const [recording, setRecording] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const startedAt = useRef(0);
  const marks = useRef<number[]>([]);
  const samples = useRef<PitchPoint[]>([]);
  const [word, setWord] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const alive = useRef(true);
  const urls = useRef<string[]>([]);
  const abort = useRef(new AbortController());
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const meter = useRef<HTMLDivElement>(null);
  const { reduced } = useSiteMotion();
  const quiet = useRef(reduced);
  quiet.current = reduced;
  useEffect(() => {
    if (!recording || !stream.current) return;
    const rings = meter.current;
    let dispose: (() => void) | undefined;
    try {
      dispose = monitorPitch(stream.current, startedAt.current, (p, level) => {
        samples.current.push(p);
        onLive({
          points: samples.current.slice(),
          duration: (performance.now() - startedAt.current) / 1000,
          starts: marks.current.slice(),
        });
        if (!quiet.current) rings?.style.setProperty('--volume', String(level));
      });
    } catch {
      setError('当前设备无法实时显示音高，停止录音后仍会分析完整片段。');
    }
    return () => {
      dispose?.();
      rings?.style.removeProperty('--volume');
    };
  }, [recording, onLive]);
  const localReference = custom || reference;
  useEffect(() => {
    alive.current = true;
    abort.current = new AbortController();
    return () => {
      alive.current = false;
      abort.current.abort();
      if (timer.current) clearInterval(timer.current);
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach((t) => {
        if (t.readyState !== 'ended') t.stop();
      });
      urls.current.forEach(URL.revokeObjectURL);
    };
  }, []);
  async function consume(blob: Blob, kind: 'own' | 'reference', starts?: number[]) {
    if (blob.size > 30 * 1024 * 1024) {
      setBusy(false);
      onLive(null);
      setError('单句文件请小于 30 MB、短于 45 秒。');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await analyze(blob, abort.current.signal);
      if (!alive.current) return;
      const url = URL.createObjectURL(blob);
      urls.current.push(url);
      const next: ResearchTrack = {
        id: kind,
        label: kind === 'own' ? '我的录音' : '本地参考',
        kind: 'singing',
        url,
        duration: result.duration,
        points: result.points,
        source: '本次浏览器会话，本地处理',
      };
      if (kind === 'own') {
        if (own) URL.revokeObjectURL(own.url);
        onOwn({ ...next, starts });
      } else {
        if (custom) URL.revokeObjectURL(custom.url);
        onReference(next);
      }
      if (!result.points.some((p) => p.hz !== null))
        setError('已保留音频，但没有识别到稳定人声音高。可回放或换一段更清晰的录音。');
    } catch (e) {
      if (alive.current && !(e instanceof DOMException && e.name === 'AbortError'))
        setError(e instanceof Error ? e.message : '无法处理音频。');
    } finally {
      if (alive.current) {
        setBusy(false);
        onLive(null);
      }
    }
  }
  function stop() {
    if (recorder.current?.state === 'recording') {
      setBusy(true);
      recorder.current.stop();
    }
    stream.current?.getTracks().forEach((t) => {
      if (t.readyState !== 'ended') t.stop();
    });
    if (timer.current) clearInterval(timer.current);
    setRecording(false);
  }
  async function start() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('当前环境不支持麦克风录音。请在 localhost 或 HTTPS 中打开，也可以导入已有录音。');
      return;
    }
    window.dispatchEvent(new Event('mujica:pause-audio'));
    setRequesting(true);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!alive.current) {
        media.getTracks().forEach((t) => {
          if (t.readyState !== 'ended') t.stop();
        });
        return;
      }
      stream.current = media;
      const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      const mr = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      recorder.current = mr;
      const chunks: BlobPart[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      mr.onerror = () => {
        stop();
        setError('录音中断，请重新尝试。');
      };
      mr.onstop = () => {
        media.getTracks().forEach((t) => {
          if (t.readyState !== 'ended') t.stop();
        });
        if (timer.current) clearInterval(timer.current);
        if (alive.current) {
          setRecording(false);
          void consume(new Blob(chunks, { type: mr.mimeType }), 'own', marks.current.slice());
        }
      };
      mr.start();
      startedAt.current = performance.now();
      marks.current = hasTiming || !characters.length ? [] : [0];
      samples.current = [];
      setWord(0);
      onRecordingStart();
      onLive({ points: [], duration: 0, starts: marks.current.slice() });
      setSeconds(0);
      setRecording(true);
      const started = Date.now();
      timer.current = setInterval(() => {
        const s = Math.floor((Date.now() - started) / 1000);
        setSeconds(s);
        if (s >= 45) stop();
      }, 250);
    } catch (e) {
      stream.current?.getTracks().forEach((t) => {
        if (t.readyState !== 'ended') t.stop();
      });
      if (alive.current)
        setError(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? '麦克风未获授权。允许访问后重试，或导入已有录音。'
            : '无法打开麦克风，请检查设备是否可用。',
        );
    } finally {
      if (alive.current) setRequesting(false);
    }
  }
  const tracks = [...(localReference ? [localReference] : []), ...(own ? [own] : [])];
  return (
    <div className="recording-workbench">
      <div className="recording-intro">
        <div>
          <h3>录下你的乡音</h3>
          <p>听一句，唱一句。把自己的起伏与参考声音放在一起。</p>
        </div>
        <div className={`record-control ${recording ? 'is-recording' : ''}`}>
          <div className="mic-meter" ref={meter}>
            <i />
            <i />
            <i />
            <button
              className="record-button"
              aria-label={recording ? '停止录音' : '开始录音'}
              disabled={busy || requesting}
              onClick={() => (recording ? stop() : void start())}
            >
              {recording ? <Square size={20} /> : <Mic size={24} />}
            </button>
          </div>
          <span aria-live="polite">
            {recording
              ? `录制中 ${seconds}s / 45s`
              : requesting
                ? '等待麦克风授权'
                : busy
                  ? '正在分析声音…'
                  : '点击开始录音'}
          </span>
        </div>
      </div>
      {recording && marks.current.length > 0 && (
        <div className="mark-lyrics">
          <span>
            正在录第 {word + 1} 字 <b>{characters[word]}</b>
          </span>
          <button
            disabled={word + 1 >= characters.length}
            onClick={() => {
              marks.current.push((performance.now() - startedAt.current) / 1000);
              setWord(marks.current.length - 1);
            }}
          >
            下一字{word + 1 < characters.length ? ' · ' + characters[word + 1] : ''}
          </button>
          <small>唱到下一字时点按，记录实际换字时间。</small>
        </div>
      )}
      <div className="audio-imports">
        <label className="file-button">
          导入参考片段
          <input
            aria-label="导入参考片段"
            type="file"
            accept="audio/*"
            disabled={busy || recording || requesting}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void consume(f, 'reference');
              e.target.value = '';
            }}
          />
        </label>
        <label className="file-button">
          导入我的录音
          <input
            aria-label="导入我的录音"
            type="file"
            accept="audio/*"
            disabled={busy || recording || requesting}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void consume(f, 'own');
              e.target.value = '';
            }}
          />
        </label>
        <small>单句音频 ≤ 45 秒 · 文件 ≤ 30 MB · 仅在本机处理</small>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {tracks.length > 0 && (
        <>
          <div className="comparison-audio">
            {localReference && (
              <Waveform
                url={localReference.url}
                label="A / 参考声音"
                onTime={onTime}
                startAt={Math.min(seek, localReference.duration)}
                seekToken={seekToken}
              />
            )}{' '}
            {own && (
              <div>
                <Waveform
                  color="#ff4d3d"
                  url={own.url}
                  label="B / 我的录音"
                  startAt={Math.min(own.duration, Math.max(0, seek - offset))}
                  seekToken={seekToken}
                  onTime={(t) => onTime(t + offset)}
                />
                <div className="recording-actions">
                  <a href={own.url} download="mujica-my-voice">
                    下载我的录音 ↓
                  </a>
                  <button
                    onClick={() => {
                      URL.revokeObjectURL(own.url);
                      onOwn(null);
                    }}
                  >
                    清除录音
                  </button>
                </div>
              </div>
            )}
          </div>
          {localReference && own && (
            <label className="offset-control">
              我的录音相对参考偏移：{offset.toFixed(2)} 秒
              <input
                aria-label="录音对齐偏移"
                type="range"
                min="-5"
                max="5"
                step=".05"
                value={offset}
                onChange={(e) => onOffset(Number(e.target.value))}
              />
              <button onClick={() => onOffset(0)}>重置</button>
            </label>
          )}

          <p className="small-note">
            本地音高为单声部探索性估计（YIN 差分阈值 0.15，65–550
            Hz），不作为正式语言学标注或演唱评分。
          </p>
        </>
      )}
      <p className="privacy-note">
        录音不会上传。离开此页将释放麦克风和本次临时录音；需要保留时请先下载。
      </p>
    </div>
  );
}
