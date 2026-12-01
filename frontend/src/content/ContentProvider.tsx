import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Catalog } from './types';
const Context = createContext<Catalog | null>(null);
export function useContent() {
  const value = useContext(Context);
  if (!value) throw new Error('Content is not loaded');
  return value;
}
export function ContentProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Catalog | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    fetch('/content/catalog.json', { signal: controller.signal, cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => {
        if (d.schemaVersion !== 1 || !Array.isArray(d.songs)) throw new Error();
        setData(d);
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    if (!data) return;
    const t = data.site.theme;
    const s = document.documentElement.style;
    s.setProperty('--accent', `var(--theme-accent,${t.accent})`);
    s.setProperty('--motion-scale', String(t.motionScale || 1));
    s.setProperty('--stage-bg', `var(--theme-bg,${t.background})`);
    s.setProperty('--paper-bg', `var(--theme-surface,${t.paper})`);
    s.setProperty('--stage-surface', `var(--theme-surface,${t.surface || '#0e1522'})`);
    s.setProperty(
      '--display-font',
      t.font === 'sans'
        ? '"Noto Sans SC Variable", "Microsoft YaHei", sans-serif'
        : '"Noto Serif SC Variable", "Songti SC", SimSun, serif',
    );
  }, [data]);
  if (error)
    return (
      <div className="loading-screen">
        <p>暂时无法打开声音档案。</p>
        <button onClick={() => setAttempt((v) => v + 1)}>重新加载</button>
      </div>
    );
  if (!data)
    return (
      <div className="loading-screen" role="status">
        <span className="sound-logo">〰</span>
        <p>正在打开歌曲档案…</p>
      </div>
    );
  return <Context.Provider value={data}>{children}</Context.Provider>;
}
