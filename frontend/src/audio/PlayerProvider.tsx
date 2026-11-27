import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Recording } from '../types/catalog';

interface Player {
  recording: Recording | null;
  time: number;
  duration: number;
  playing: boolean;
  preview: boolean;
  error: string | null;
  playRecording: (recording: Recording, startMs?: number, limitSeconds?: number) => Promise<void>;
  toggle: () => Promise<void>;
  seek: (seconds: number) => void;
  getFrequencyData: () => Uint8Array | null;
}
const Context = createContext<Player | null>(null);
export function usePlayer() {
  const value = useContext(Context);
  if (!value) throw new Error('PlayerProvider is missing');
  return value;
}
export function PlayerProvider({ children }: { children: ReactNode }) {
  // Keep remote media playable without requiring third-party CORS headers.
  const local = useRef<HTMLAudioElement>(null);
  const remote = useRef<HTMLAudioElement>(null);
  const active = useRef<HTMLAudioElement | null>(null);
  const graph = useRef<{
    context: AudioContext;
    source: MediaElementAudioSourceNode;
    analyser: AnalyserNode;
    bins: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const current = useRef<Recording | null>(null);
  const pendingSeek = useRef<number | null>(null);
  const clipEnd = useRef<number | null>(null);
  const clipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const generation = useRef(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function connect(element: HTMLAudioElement) {
    if (element !== local.current || typeof AudioContext === 'undefined') return;
    if (!graph.current) {
      let context: AudioContext | undefined;
      try {
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        const source = context.createMediaElementSource(element);
        source.connect(analyser);
        analyser.connect(context.destination);
        graph.current = {
          context,
          analyser,
          source,
          bins: new Uint8Array(analyser.frequencyBinCount),
        };
      } catch {
        void context?.close().catch(() => {});
      }
    }
    void graph.current?.context.resume().catch(() => {});
  }
  const getFrequencyData = useCallback(() => {
    const node = graph.current;
    if (
      !node ||
      active.current !== local.current ||
      active.current?.paused ||
      node.context.state !== 'running'
    )
      return null;
    node.analyser.getByteFrequencyData(node.bins);
    return node.bins;
  }, []);
  function scheduleClip() {
    clearTimeout(clipTimer.current);
    const element = active.current;
    if (!element || element.paused || clipEnd.current === null) return;
    const remaining = clipEnd.current - element.currentTime;
    if (remaining <= 0.02) {
      element.pause();
      clipEnd.current = null;
    } else {
      clipTimer.current = setTimeout(scheduleClip, (remaining * 1000) / element.playbackRate);
    }
  }
  async function playRecording(next: Recording, startMs = 0, limitSeconds?: number) {
    const localUrl = new URL(next.audio_url, location.href).origin === location.origin;
    const element = localUrl ? local.current : remote.current;
    if (!element) return;
    const token = ++generation.current;
    const seconds = Math.max(0, Math.min(startMs / 1000, next.duration_ms / 1000));
    clearTimeout(clipTimer.current);
    if (active.current !== element) active.current?.pause();
    active.current = element;
    connect(element);
    setError(null);
    clipEnd.current = limitSeconds ? seconds + limitSeconds : null;
    setPreview(Boolean(limitSeconds));
    if (current.current?.id !== next.id || current.current.audio_url !== next.audio_url) {
      element.pause();
      current.current = next;
      setRecording(next);
      pendingSeek.current = seconds;
      element.src = next.audio_url;
      element.load();
      setDuration(next.duration_ms / 1000);
    } else if (element.readyState >= 1) element.currentTime = seconds;
    else {
      pendingSeek.current = seconds;
      element.load();
    }
    setTime(seconds);
    try {
      await element.play();
      if (token === generation.current) scheduleClip();
    } catch (cause) {
      if (
        token === generation.current &&
        !(cause instanceof DOMException && cause.name === 'AbortError')
      )
        setError('音频暂时无法播放，请重试或选择其他版本。');
    }
  }
  async function toggle() {
    const element = active.current;
    if (!element) return;
    clipEnd.current = null;
    clearTimeout(clipTimer.current);
    if (!element.paused) {
      element.pause();
      return;
    }
    setPreview(false);
    setError(null);
    connect(element);
    try {
      await element.play();
    } catch {
      setError('无法开始播放，请再次点击播放按钮。');
    }
  }
  function seek(seconds: number) {
    const element = active.current;
    if (!element) return;
    clipEnd.current = null;
    clearTimeout(clipTimer.current);
    setPreview(false);
    const target = Math.max(0, Math.min(seconds, duration));
    if (element.readyState >= 1) element.currentTime = target;
    else pendingSeek.current = target;
    setTime(target);
  }
  useEffect(() => {
    const pause = (event: Event) => {
      if ((event as CustomEvent).detail !== active.current) active.current?.pause();
    };
    window.addEventListener('mujica:pause-audio', pause);
    return () => {
      window.removeEventListener('mujica:pause-audio', pause);
      clearTimeout(clipTimer.current);
      const node = graph.current;
      if (node) {
        node.source.disconnect();
        node.analyser.disconnect();
        void node.context.close().catch(() => {});
        graph.current = null;
      }
    };
  }, []);
  return (
    <Context.Provider
      value={{
        recording,
        time,
        duration,
        playing,
        preview,
        error,
        playRecording,
        toggle,
        seek,
        getFrequencyData,
      }}
    >
      {children}
      {[local, remote].map((ref, index) => (
        <audio
          key={index}
          ref={ref}
          preload="none"
          onLoadedMetadata={({ currentTarget: el }) => {
            if (el !== active.current) return;
            if (Number.isFinite(el.duration)) setDuration(el.duration);
            if (pendingSeek.current !== null) {
              el.currentTime = pendingSeek.current;
              pendingSeek.current = null;
            }
          }}
          onPlaying={({ currentTarget: el }) => {
            if (el !== active.current) return;
            setPlaying(true);
            scheduleClip();
            window.dispatchEvent(new CustomEvent('mujica:pause-audio', { detail: el }));
          }}
          onPause={({ currentTarget: el }) => {
            if (el === active.current && el.paused) {
              clearTimeout(clipTimer.current);
              setPlaying(false);
            }
          }}
          onWaiting={({ currentTarget: el }) => {
            if (el === active.current) {
              clearTimeout(clipTimer.current);
              setPlaying(false);
            }
          }}
          onEnded={({ currentTarget: el }) => {
            if (el === active.current) {
              setPlaying(false);
              setPreview(false);
              setTime(el.duration);
            }
          }}
          onTimeUpdate={({ currentTarget: el }) => {
            if (el === active.current) {
              setTime(el.currentTime);
              scheduleClip();
            }
          }}
          onError={({ currentTarget: el }) => {
            if (el === active.current) {
              setPlaying(false);
              setError('音频文件暂不可用，请重试。');
            }
          }}
        />
      ))}
    </Context.Provider>
  );
}
