import type { LyricNote } from './types';
// Match the same normalized phrase as the content validator while preserving every original glyph.
export function tokenize(lyric: string, notes: LyricNote[]) {
  const cleaned = (text: string) => text.replace(/[\s\p{P}]/gu, '');
  const chars = Array.from(lyric);
  const letters = chars.flatMap((c, i) => (cleaned(c) ? [{ c, i }] : []));
  // Tonal notes describe occurrences in lyric order; v2 phrase notes are reusable.
  const positioned = new Map<number, LyricNote>();
  let cursor = 0;
  const hasTone = (n: LyricNote) =>
    Boolean(n.tone_class || n.tone_value || n.sandhi_tone_value || n.tonal_contour_points?.length);
  for (const note of notes.filter(hasTone)) {
    const index = letters.findIndex(({ c }, i) => i >= cursor && c === cleaned(note.phrase));
    if (index < 0) continue;
    positioned.set(index, note);
    cursor = index + 1;
  }
  const terms = notes
    .filter((n) => !hasTone(n))
    .map((note) => ({ note, term: Array.from(cleaned(note.phrase)) }))
    .filter((n) => n.term.length)
    .sort((a, b) => b.term.length - a.term.length);
  const parts: { text: string; note?: LyricNote }[] = [];
  let pos = 0;
  for (let j = 0; j < letters.length; j++) {
    const single = positioned.get(j);
    const match = single
      ? { note: single, term: [letters[j].c] }
      : terms.find(({ term }) =>
          term.every((c, k) => !positioned.has(j + k) && letters[j + k]?.c === c),
        );
    if (!match) continue;
    const start = letters[j].i,
      end = letters[j + match.term.length - 1].i + 1;
    if (start > pos) parts.push({ text: chars.slice(pos, start).join('') });
    parts.push({ text: chars.slice(start, end).join(''), note: match.note });
    pos = end;
    j += match.term.length - 1;
  }
  if (pos < chars.length) parts.push({ text: chars.slice(pos).join('') });
  return parts;
}

export function lyricColumns(lyric: string, notes: LyricNote[] = []) {
  const columns: { text: string; note?: LyricNote; breakBefore: boolean }[] = [];
  let breakBefore = false;
  for (const part of tokenize(lyric, notes)) {
    for (const text of Array.from(part.text)) {
      if (/[，。！？；,;.!?\n]/u.test(text)) breakBefore = true;
      if (/[\s\p{P}]/u.test(text)) continue;
      columns.push({ text, note: part.note?.phrase === text ? part.note : undefined, breakBefore });
      breakBefore = false;
    }
  }
  return columns;
}
