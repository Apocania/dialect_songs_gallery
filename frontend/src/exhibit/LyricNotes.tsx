import { useId, useMemo, useState } from 'react';
import { BookOpenText } from 'lucide-react';
import type { ExhibitSong, LyricNote } from '../content/types';

// Match the same normalized phrase as the content validator while preserving every original glyph.
function tokenize(lyric: string, notes: LyricNote[]) {
  const cleaned = (text: string) => text.replace(/[\s\p{P}]/gu, '');
  const chars = Array.from(lyric);
  const letters = chars.flatMap((c, i) => (cleaned(c) ? [{ c, i }] : []));
  const terms = notes
    .map((note) => ({ note, term: Array.from(cleaned(note.phrase)) }))
    .filter((n) => n.term.length)
    .sort((a, b) => b.term.length - a.term.length);
  const parts: { text: string; note?: LyricNote }[] = [];
  let pos = 0;
  for (let j = 0; j < letters.length; j++) {
    const match = terms.find(({ term }) => term.every((c, k) => letters[j + k]?.c === c));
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
export function LyricNotes({ song }: { song: ExhibitSong }) {
  const [focus, setFocus] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const id = useId();
  const parts = useMemo(
    () => tokenize(song.lyric, song.lyricNotes || []),
    [song.lyric, song.lyricNotes],
  );
  const selected = hover ?? pinned ?? focus;
  const note = selected === null ? undefined : parts[selected].note;
  function dismiss() {
    setFocus(null);
    setPinned(null);
    setHover(null);
  }
  return (
    <section
      className="lyric-interlude container"
      onKeyDown={(e) => {
        if (e.key === 'Escape') dismiss();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) dismiss();
      }}
    >
      <div className="lyric-heading">
        <BookOpenText size={24} />
        <h2>听懂这句乡音</h2>
        <p>《{song.title}》歌词选段</p>
      </div>
      <div className="lyric-desk">
        <blockquote>
          {parts.map((p, i) =>
            p.note ? (
              <button
                key={i}
                aria-label={p.text + ' · ' + p.note.pronunciation}
                aria-pressed={pinned === i}
                aria-describedby={selected === i ? id : undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHover(i);
                }}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setFocus(i)}
                onClick={() => {
                  setHover(null);
                  setFocus(null);
                  setPinned(pinned === i ? null : i);
                }}
              >
                <strong>{p.text}</strong>
                <small>{p.note.pronunciation}</small>
              </button>
            ) : (
              <span className="plain-lyric" key={i}>
                {p.text.split(/(，)/u).map((t, j) =>
                  t === '，' ? (
                    <span key={j}>
                      ，<wbr />
                    </span>
                  ) : (
                    t
                  ),
                )}
              </span>
            ),
          )}
        </blockquote>
        {song.lyricNotes?.length ? (
          <div className={'lyric-gloss ' + (note ? 'open' : '')} id={id} aria-live="polite">
            {note ? (
              <>
                <b>{note.phrase}</b>
                <i>{note.pronunciation}</i>
                <strong>{note.meaning}</strong>
                <span>{note.note}</span>
              </>
            ) : (
              <span>点按带注音的词，查看释义。</span>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
