import { useEffect, useRef } from 'react';
import { useSiteMotion } from '../../app/motion';
export function AcousticLines() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { reduced } = useSiteMotion();
  useEffect(() => {
    const el = ref.current!,
      card = el.closest('a')!;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    function draw(phase: number, gain: number) {
      const { width: w, height: h } = el;
      ctx!.clearRect(0, 0, w, h);
      ['#00f0b5', '#ffb020'].forEach((color, i) => {
        ctx!.beginPath();
        ctx!.strokeStyle = color;
        ctx!.lineWidth = i ? 2 : 3;
        for (let x = 0; x <= w; x += 2) {
          const t = x / w;
          const envelope = Math.sin(Math.PI * t) ** 2;
          const y =
            h / 2 + Math.sin(t * (30 + i * 14) + phase) * Math.cos(t * 8 - i) * envelope * h * gain;
          if (!x) ctx!.moveTo(x, y);
          else ctx!.lineTo(x, y);
        }
        ctx!.stroke();
      });
    }
    draw(0, 0.37);
    if (reduced) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const b = card.getBoundingClientRect();
      draw(((e.clientX - b.left) / b.width) * 7, 0.18 + (0.3 * (e.clientY - b.top)) / b.height);
    };
    const reset = () => draw(0, 0.37);
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', reset);
    return () => {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerleave', reset);
    };
  }, [reduced]);
  return (
    <canvas className="acoustic-lines" ref={ref} width={640} height={200} aria-hidden="true" />
  );
}
