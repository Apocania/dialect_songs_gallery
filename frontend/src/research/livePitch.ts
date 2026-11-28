import type { PitchPoint } from '../content/types';

// Feed short microphone windows to the same 8 kHz YIN worker used for file imports.
export function monitorPitch(
  stream: MediaStream,
  started: number,
  onPoint: (p: PitchPoint, level: number) => void,
) {
  const context = new AudioContext();
  let worker: Worker | undefined,
    source: MediaStreamAudioSourceNode | undefined,
    timer: number | undefined;
  const dispose = () => {
    window.clearInterval(timer);
    worker?.terminate();
    source?.disconnect();
    void context.close().catch(() => {});
  };
  try {
    const analyser = context.createAnalyser();
    const rate = 8000,
      windowSize = 640,
      ratio = context.sampleRate / rate;
    analyser.fftSize = Math.min(32768, 2 ** Math.ceil(Math.log2(windowSize * ratio)));
    source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    void context.resume().catch(() => {});
    worker = new Worker(new URL('./pitch.worker.ts', import.meta.url), { type: 'module' });
    const raw = new Float32Array(analyser.fftSize);
    let pending = false,
      time = 0,
      level = 0;
    worker.onmessage = (event: MessageEvent<PitchPoint[]>) => {
      pending = false;
      onPoint({ time, hz: event.data[0]?.hz ?? null }, level);
    };
    timer = window.setInterval(() => {
      if (pending || context.state !== 'running') return;
      analyser.getFloatTimeDomainData(raw);
      const block = new Float32Array(windowSize),
        length = Math.ceil(block.length * ratio);
      // High-rate devices can expose a window longer than the default analyser buffer.
      if (length > raw.length) return;
      let power = 0;
      for (let i = 0; i < block.length; i++) {
        const a = raw.length - length + Math.floor(i * ratio);
        const b = Math.max(a + 1, raw.length - length + Math.floor((i + 1) * ratio));
        let sum = 0;
        for (let j = a; j < b; j++) sum += raw[j];
        block[i] = sum / (b - a);
        power += block[i] ** 2;
      }
      level = Math.min(1, Math.sqrt(power / block.length) * 3);
      time = Math.max(0, (performance.now() - started) / 1000 - (block.length - 256) / rate);
      pending = true;
      worker!.postMessage({ samples: block, rate }, [block.buffer]);
    }, 85);
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
