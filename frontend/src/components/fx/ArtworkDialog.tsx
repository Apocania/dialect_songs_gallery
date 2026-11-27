import { useLayoutEffect, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useSiteMotion } from '../../app/motion';
import type { Artwork } from '../../content/types';

export function ArtworkDialog({
  art,
  origin,
  onClose,
}: {
  art: Artwork;
  origin: HTMLButtonElement;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    photo = useRef<HTMLImageElement>(null);
  const [zoom, setZoom] = useState(false);
  const { reduced } = useSiteMotion();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      if (origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, [origin]);
  function morph() {
    if (reduced || !photo.current) return;
    const start = origin.getBoundingClientRect(),
      end = photo.current.getBoundingClientRect();
    if (!end.width || !end.height) return;
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.top + start.height / 2 - end.top - end.height / 2;
    photo.current.animate(
      [
        {
          transform: `translate(${dx}px,${dy}px) scale(${Math.min(start.width / end.width, start.height / end.height)})`,
          opacity: 0.45,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
  }
  return (
    <dialog
      ref={ref}
      className="artwork-dialog"
      aria-label={art.alt || '查看原图'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lightbox-toolbar">
        <span>原图细览</span>
        <button
          aria-label={zoom ? '适应窗口' : '放大细节'}
          aria-pressed={zoom}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? <Minus /> : <Plus />}
        </button>
        <button aria-label="关闭原图" autoFocus onClick={onClose}>
          <X />
        </button>
      </div>
      <div className={'lightbox-viewport' + (zoom ? ' zoomed' : '')} data-lenis-prevent="">
        <img ref={photo} src={art.src || art.mobile} alt={art.alt} onLoad={morph} />
      </div>
      <p>
        {art.alt}
        <small>{art.credit}</small>
      </p>
    </dialog>
  );
}
