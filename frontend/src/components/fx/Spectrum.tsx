import { useEffect, useRef } from 'react';
import { usePlayer } from '../../audio/PlayerProvider';
import { useSiteMotion } from '../../app/motion';

export function Spectrum({
  radial = false,
  count = 12,
  color = '#00f0b5',
  songId,
}: {
  radial?: boolean;
  count?: number;
  color?: string;
  songId?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { getFrequencyData, playing, recording } = usePlayer();
  const { reduced } = useSiteMotion();
  const active = playing && (!songId || recording?.song_id === songId);
  useEffect(() => {
    const el = ref.current!;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    let frame = 0,
      visible = false;
    function draw() {
      const w = el.width,
        h = el.height;
      ctx!.clearRect(0, 0, w, h);
      const bins = active && !reduced ? getFrequencyData() : null;
      ctx!.strokeStyle = window.mujicaTheme.getSnapshot() === 'light' ? '#295970' : color;
      ctx!.lineWidth = radial ? 2.4 : Math.max(2, (w / count) * 0.5);
      ctx!.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const energy = (bins?.[Math.round(Math.pow(1 + i / count, 7) - 1)] ?? 0) / 255;
        ctx!.beginPath();
        if (radial) {
          const a = (i / count) * 2 * Math.PI - Math.PI / 2,
            r = w * 0.431;
          const length = 2 + energy * w * 0.06;
          ctx!.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
          ctx!.lineTo(w / 2 + Math.cos(a) * (r + length), h / 2 + Math.sin(a) * (r + length));
        } else {
          const x = ((i + 0.5) * w) / count,
            size = 1.5 + energy * (h * 0.46);
          ctx!.moveTo(x, h / 2 - size);
          ctx!.lineTo(x, h / 2 + size);
        }
        ctx!.stroke();
      }
      if (active && !reduced && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    const refresh = () => {
      cancelAnimationFrame(frame);
      draw();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    observer.observe(el);
    window.addEventListener('mujica:theme-paint', refresh);
    document.addEventListener('visibilitychange', refresh);
    draw();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('mujica:theme-paint', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [radial, count, color, getFrequencyData, active, reduced]);
  return (
    <canvas
      aria-hidden="true"
      className={radial ? 'radial-spectrum' : 'bar-spectrum'}
      ref={ref}
      width={radial ? 420 : count * 7}
      height={radial ? 420 : 46}
    />
  );
}
