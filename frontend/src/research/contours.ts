import type { LyricNote, PitchPoint, Syllable } from '../content/types';

export type Column = { text: string; note?: LyricNote; breakBefore?: boolean };
export type Interval = { start: number; end: number; annotationNote?: string };
export type PitchTake = { points: PitchPoint[]; duration: number; starts?: number[] };
export type Trend = 'up' | 'down' | 'level' | 'short' | 'turn' | 'unknown';
export const trendLabel: Record<Trend, string> = {
  up: '升',
  down: '降',
  level: '平',
  short: '短调',
  turn: '曲折',
  unknown: '未定',
};

export function characterIntervals(columns: Column[], syllables: Syllable[]): (Interval | null)[] {
  const intervals = columns.map((): Interval | null => null);
  let index = 0;
  for (const s of syllables) {
    const chars = Array.from(s.text.replace(/[\s\p{P}]/gu, ''));
    if (chars.length === 1 && columns[index]?.text === chars[0])
      intervals[index] = { start: s.start, end: s.end, annotationNote: s.annotationNote };
    index += chars.length;
  }
  return intervals;
}

// Five tone levels are equally spaced. Use the attested contextual tone at its own occurrence.
export function characterTone(note?: LyricNote) {
  const digits = note?.sandhi_tone_value || note?.tone_value;
  return digits ? Array.from(digits, (d) => (Number(d) - 1) / 4) : note?.tonal_contour_points || [];
}

export function toneTrend(values: number[]): Trend {
  if (!values.length) return 'unknown';
  if (values.length === 1) return 'short';
  const steps = values.slice(1).map((n, i) => Math.sign(n - values[i]));
  if (steps.every((n) => n === 0)) return 'level';
  if (steps.every((n) => n >= 0)) return 'up';
  if (steps.every((n) => n <= 0)) return 'down';
  return 'turn';
}

function medianHz(values: number[]) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.sqrt(sorted[mid - 1] * sorted[mid]);
}

export function summarizeMelody(points: PitchPoint[], interval: Interval | null) {
  const frames = interval
    ? points.filter((p) => p.time >= interval.start && p.time < interval.end)
    : [];
  type Voiced = { time: number; hz: number };
  const voiced = frames.filter((p): p is Voiced => p.hz !== null && p.hz > 0);
  const hz = medianHz(voiced.map((p) => p.hz));
  // Do not infer a slope across silence, a pitch-tracker dropout or an abrupt register jump.
  let run: Voiced[] = [],
    longest: Voiced[] = [];
  for (const p of frames) {
    if (p.hz === null) {
      run = [];
      continue;
    }
    const prev = run.at(-1);
    if (prev && (p.time - prev.time > 0.085 || Math.abs(12 * Math.log2(p.hz / prev.hz)) > 3.5))
      run = [];
    run.push({ time: p.time, hz: p.hz });
    if (run.length > longest.length) longest = run;
  }
  let trend: Trend = 'unknown',
    firstHz: number | null = null,
    lastHz: number | null = null;
  if (longest.length >= 4 && longest.length >= voiced.length * 0.6) {
    const first = longest[0].time,
      last = longest[longest.length - 1].time,
      third = (last - first) / 3;
    const head = longest.filter((p) => p.time <= first + third + 1e-8);
    const tail = longest.filter((p) => p.time >= last - third - 1e-8);
    if (last - first >= 0.059 && head.length >= 2 && tail.length >= 2) {
      firstHz = medianHz(head.map((p) => p.hz))!;
      lastHz = medianHz(tail.map((p) => p.hz))!;
      const delta = 12 * Math.log2(lastHz / firstHz);
      trend = Math.abs(delta) < 0.75 ? 'level' : delta > 0 ? 'up' : 'down';
    }
  }
  return { hz, trend, firstHz, lastHz, count: voiced.length, frames };
}

export function compareTrends(tone: Trend, melody: Trend, annotationNote?: string) {
  if (annotationNote) return { state: 'unknown', label: '异写待核' };
  if (tone === 'short') return { state: 'unknown', label: '短调' };
  if (tone === 'turn') return { state: 'unknown', label: '曲折调' };
  if (tone === 'unknown' || melody === 'unknown') return { state: 'unknown', label: '采样不足' };
  if (tone === melody)
    return { state: 'same', label: tone === 'level' ? '均平稳' : '同' + trendLabel[tone] };
  return {
    state: 'opposite',
    label: tone === 'level' || melody === 'level' ? '走势有别' : '升降相反',
  };
}
