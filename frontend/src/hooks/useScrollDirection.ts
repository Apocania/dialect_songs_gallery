import { useEffect, useState } from 'react';

export function useScrollDirection(route: string, threshold = 8) {
  const [direction, setDirection] = useState<'idle' | 'up' | 'down'>('idle');
  useEffect(() => {
    let anchor = Math.max(0, window.scrollY);
    setDirection('idle');
    function update() {
      const y = Math.max(0, window.scrollY);
      if (y <= threshold) {
        anchor = y;
        setDirection('idle');
        return;
      }
      const delta = y - anchor;
      if (Math.abs(delta) < threshold) return;
      setDirection(delta > 0 ? 'down' : 'up');
      anchor = y;
    }
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [route, threshold]);
  return direction;
}
