import Lenis from 'lenis';
import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useSiteMotion } from '../app/motion';
import 'lenis/dist/lenis.css';

const ScrollContext = createContext<React.RefObject<Lenis | null> | null>(null);
export const useScrollEngine = () => useContext(ScrollContext);
export function SmoothScroll({ children }: { children: ReactNode }) {
  const instance = useRef<Lenis | null>(null);
  const { reduced } = useSiteMotion();
  useLayoutEffect(() => {
    if (reduced) return;
    const engine = new Lenis({
      autoRaf: true,
      duration: 0.85,
      prevent: (el) => Boolean(el.closest('dialog,.map-preview,.reading-nav')),
    });
    instance.current = engine;
    return () => {
      engine.destroy();
      instance.current = null;
    };
  }, [reduced]);
  return <ScrollContext.Provider value={instance}>{children}</ScrollContext.Provider>;
}
