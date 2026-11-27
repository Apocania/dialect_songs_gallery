import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePlayer } from '../../audio/PlayerProvider';
import { useSiteMotion } from '../../app/motion';

const SonicField = lazy(() => import('./SonicField'));
// The photograph and CSS light fields remain available if WebGL initialization fails.
class ShaderFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export default function SonicShaderBg() {
  const { getFrequencyData } = usePlayer();
  const { reduced } = useSiteMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const el = ref.current!;
    const probe = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    setAvailable(Boolean(probe));
    probe?.getExtension('WEBGL_lose_context')?.loseContext();
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [reduced]);
  return (
    <div className="sonic-field" ref={ref} aria-hidden="true">
      {!reduced && available && (
        <ShaderFallback>
          <Suspense fallback={null}>
            <SonicField visible={visible} sample={getFrequencyData} />
          </Suspense>
        </ShaderFallback>
      )}
    </div>
  );
}
