import { motion, useMotionValue, useSpring, type MotionValue } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import { useSiteMotion } from '../../app/motion';

export function SplitText({ text }: { text: string }) {
  const { reduced, scale } = useSiteMotion();
  if (reduced) return <>{text}</>;
  return (
    <span aria-label={text}>
      {Array.from(text, (letter, i) => (
        <motion.span
          aria-hidden="true"
          className="split-letter"
          key={i}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.045 * scale, duration: 0.42 * scale }}
        >
          {letter}
        </motion.span>
      ))}
    </span>
  );
}
export function TiltedCard({
  children,
  className = '',
  magnetic = false,
}: {
  children: ReactNode;
  className?: string;
  magnetic?: boolean;
}) {
  const { reduced } = useSiteMotion();
  const x = useMotionValue(0),
    y = useMotionValue(0);
  const horizontal = useSpring(x, { stiffness: 210, damping: 24 }),
    vertical = useSpring(y, { stiffness: 210, damping: 24 });
  function reset() {
    x.set(0);
    y.set(0);
  }
  useEffect(() => {
    if (reduced) {
      horizontal.jump(0);
      vertical.jump(0);
      x.set(0);
      y.set(0);
    }
  }, [reduced, horizontal, vertical, x, y]);
  return (
    <motion.div
      className={className}
      style={
        reduced
          ? undefined
          : magnetic
            ? { x: horizontal, y: vertical }
            : { transformPerspective: 900, rotateX: vertical, rotateY: horizontal }
      }
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse') return;
        const box = e.currentTarget.getBoundingClientRect();
        x.set(((e.clientX - box.left) / box.width - 0.5) * 8);
        y.set(((e.clientY - box.top) / box.height - 0.5) * (magnetic ? 8 : -8));
      }}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      {children}
    </motion.div>
  );
}

export function ActivePill({ id }: { id: string }) {
  const { reduced } = useSiteMotion();
  return (
    <motion.span
      aria-hidden="true"
      className="active-pill"
      layoutId={reduced ? undefined : id}
      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
    />
  );
}
export function Marquee({ items, reverse = false }: { items: string[]; reverse?: boolean }) {
  const { reduced } = useSiteMotion();
  if (!items.length) return null;
  const row = (copy: number) => (
    <div key={copy} aria-hidden={copy ? true : undefined} className="marquee-group">
      {items.map((word, i) => (
        <span key={i}>
          {word}
          <i aria-hidden="true">✳</i>
        </span>
      ))}
    </div>
  );
  return (
    <div className={'marquee ' + (reverse ? 'reverse' : '')}>
      <div className="marquee-track" style={reduced ? { animation: 'none' } : undefined}>
        {[0, 1, 2, 3].map(row)}
      </div>
    </div>
  );
}
export function Timeline({ progress }: { progress: MotionValue<number> }) {
  const { reduced } = useSiteMotion();
  return (
    <div className="timeline-rail" aria-hidden="true">
      {!reduced && <motion.i style={{ scaleY: progress }} />}
    </div>
  );
}
