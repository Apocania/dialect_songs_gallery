import { useId, useMemo, useState } from 'react';
import { BookOpenText } from 'lucide-react';
import type { ExhibitSong } from '../content/types';

import { tokenize } from '../content/lyric';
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
      id="lyrics"
      className="lyric-interlude container"
      onKeyDown={(e) => {
        if (e.key === 'Escape') dismiss();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget?.id !== 'theme-toggle')
          dismiss();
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
                {note.tone_value && (
                  <strong>
                    {note.tone_class} · {note.tone_value}
                    {note.sandhi_tone_value && ' → ' + note.sandhi_tone_value + '（连读）'}
                  </strong>
                )}
                <span>{note.meaning}</span>
                {note.note && <span>{note.note}</span>}
              </>
            ) : (
              <span>点一个字，看看它怎么读、什么意思。</span>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
