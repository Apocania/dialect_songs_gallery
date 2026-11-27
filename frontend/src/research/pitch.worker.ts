/// <reference lib="webworker" />
// YIN-style normalized difference. Exploratory monophonic F0, not pronunciation scoring.
self.onmessage = (event: MessageEvent<{ samples: Float32Array; rate: number }>) => {
  const { samples, rate } = event.data;
  const size = 512,
    hop = 160,
    maxLag = Math.floor(rate / 65),
    minLag = Math.floor(rate / 550);
  const points: { time: number; hz: number | null }[] = [];
  for (let start = 0; start + size + maxLag < samples.length; start += hop) {
    let power = 0;
    for (let i = 0; i < size; i++) power += samples[start + i] ** 2;
    let hz: number | null = null;
    if (Math.sqrt(power / size) > 0.008) {
      const diff = new Float32Array(maxLag + 1);
      let sum = 0;
      for (let lag = 1; lag <= maxLag; lag++) {
        let d = 0;
        for (let i = 0; i < size; i++) {
          const delta = samples[start + i] - samples[start + i + lag];
          d += delta * delta;
        }
        sum += d;
        diff[lag] = sum ? (d * lag) / sum : 1;
      }
      for (let lag = minLag; lag < maxLag - 1; lag++) {
        if (diff[lag] < 0.15) {
          while (lag < maxLag - 1 && diff[lag + 1] < diff[lag]) lag++;
          const a = diff[lag - 1],
            b = diff[lag],
            c = diff[lag + 1];
          const denominator = 2 * (2 * b - c - a);
          const refined = lag + (denominator ? (c - a) / denominator : 0);
          hz = rate / refined;
          break;
        }
      }
    }
    points.push({ time: (start + size / 2) / rate, hz });
  }
  self.postMessage(points);
};
