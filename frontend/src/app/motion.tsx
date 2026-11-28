import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { MotionConfig } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useContent } from '../content/ContentProvider';

export const motionEase = [0.22, 1, 0.36, 1] as const;
export const motionDuration = { feedback: 0.18, page: 0.34, reveal: 0.62, atlas: 0.56 };

type SiteMotionValue = {
  reduced: boolean;
  scale: number;
  nativeTransition: boolean;
  onRouteReady: () => void;
  enterSong: (id: string, origin: Element) => void;
};
const Context = createContext<SiteMotionValue | null>(null);
export function useSiteMotion() {
  const value = useContext(Context);
  if (!value) throw new Error('SiteMotionProvider is required');
  return value;
}

// Keep CSS ambience offscreen and in background tabs paused, including newly mounted pages.
function useAmbientMotion() {
  useEffect(() => {
    const selector =
      '.hero-picture img,.hero-shade,.song-wash,.record-disc,.marquee-track,' +
      '.pulse-ring,.chapter-orbit,.scroll-arrow,.closing-note,.live-dot,.language-region .region-wave,.beam-trace,.mini-record,.border-beam';
    const elements = new Map<HTMLElement | SVGElement, boolean>();
    const update = (element: HTMLElement | SVGElement, visible: boolean) => {
      element.dataset.motionPaused = String(!visible || document.hidden);
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        const element = target as HTMLElement | SVGElement;
        elements.set(element, isIntersecting);
        update(element, isIntersecting);
      });
    });
    const scan = () => {
      elements.forEach((_, element) => {
        if (!element.isConnected) {
          observer.unobserve(element);
          elements.delete(element);
        }
      });
      document.querySelectorAll<HTMLElement | SVGElement>(selector).forEach((element) => {
        if (elements.has(element)) return;
        elements.set(element, false);
        update(element, false);
        observer.observe(element);
      });
    };
    const onVisibility = () => elements.forEach((visible, element) => update(element, visible));
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(document.getElementById('main-content')!, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}

const media = () => window.matchMedia('(prefers-reduced-motion: reduce)');
function subscribeMotion(listener: () => void) {
  const query = media();
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const systemReduced = () => media().matches;

export function SiteMotionProvider({ children }: { children: ReactNode }) {
  const { site } = useContent();
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useSyncExternalStore(subscribeMotion, systemReduced);
  const scale = site.theme.motionScale || 1;
  const [nativeTransition, setNativeTransition] = useState(false);
  const active = useRef<{ transition: ViewTransition; path: string } | null>(null);
  const routeReady = useRef<(() => void) | null>(null);
  const onRouteReady = useCallback(() => {
    routeReady.current?.();
    routeReady.current = null;
  }, []);
  useAmbientMotion();

  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    if (reduced) active.current?.transition.skipTransition();
  }, [reduced]);
  useEffect(() => {
    // Back/forward or another navigation must never be held behind a stale snapshot.
    if (active.current && location.pathname !== active.current.path) {
      active.current.transition.skipTransition();
      onRouteReady();
    }
  }, [location.key, location.pathname, onRouteReady]);
  useEffect(() => {
    const cancel = () => active.current?.transition.skipTransition();
    window.addEventListener('resize', cancel);
    return () => {
      cancel();
      onRouteReady();
      window.removeEventListener('resize', cancel);
    };
  }, [onRouteReady]);

  function enterSong(id: string, origin: Element) {
    if (active.current) return;
    const path = `/songs/${id}`;
    if (reduced || !document.startViewTransition) {
      navigate(path);
      return;
    }
    const box = origin.getBoundingClientRect();
    const x = Math.max(0, Math.min(innerWidth, box.left + box.width / 2));
    const y = Math.max(0, Math.min(innerHeight, box.top + box.height / 2));
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    root.style.setProperty('--atlas-origin-x', `${x}px`);
    root.style.setProperty('--atlas-origin-y', `${y}px`);
    root.style.setProperty('--atlas-radius', `${Math.ceil(radius)}px`);
    root.style.setProperty('--atlas-duration', `${motionDuration.atlas * scale}s`);
    root.dataset.navigation = 'atlas';
    const transition = document.startViewTransition(
      () =>
        new Promise<void>((resolve) => {
          // AnimatePresence removes the outgoing page asynchronously, even with duration 0.
          // Capture the new view only after RouteScroll has mounted and positioned it.
          routeReady.current = resolve;
          flushSync(() => {
            setNativeTransition(true);
            navigate(path);
          });
        }),
    );
    active.current = { transition, path };
    // A skipped snapshot is a valid navigation, not an application error.
    void transition.finished
      .catch(() => {})
      .finally(() => {
        if (active.current?.transition !== transition) return;
        active.current = null;
        delete root.dataset.navigation;
        ['--atlas-origin-x', '--atlas-origin-y', '--atlas-radius', '--atlas-duration'].forEach(
          (property) => root.style.removeProperty(property),
        );
        setNativeTransition(false);
      });
  }

  return (
    <Context.Provider
      value={{
        reduced,
        scale,
        nativeTransition,
        enterSong,
        onRouteReady,
      }}
    >
      <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>{children}</MotionConfig>
    </Context.Provider>
  );
}
