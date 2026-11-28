import type { PitchPoint } from '../content/types';
export async function analyze(
  blob: Blob,
  signal?: AbortSignal,
): Promise<{ points: PitchPoint[]; duration: number }> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await blob.arrayBuffer());
  } finally {
    await context.close();
  }
  if (decoded.duration > 45) throw new Error('请选择 45 秒以内的单句音频。');
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 8000), 8000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0).slice();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./pitch.worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = (e) => {
      cleanup();
      resolve({ points: e.data, duration: decoded.duration });
    };
    worker.onerror = () => {
      cleanup();
      reject(new Error('声音分析失败，请换一段清晰的人声音频。'));
    };
    worker.postMessage({ samples, rate: 8000 }, [samples.buffer]);
  });
}

export function normalizePitchToMidi(hz: number, minHz: number, maxHz: number) {
  if (maxHz === minHz) return 0.5;
  return Math.max(0, Math.min(1, Math.log2(hz / minHz) / Math.log2(maxHz / minHz)));
}
