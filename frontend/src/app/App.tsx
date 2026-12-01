import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, Routes, Route, useLocation, useParams } from 'react-router-dom';
import { useContent } from '../content/ContentProvider';
import { PlayerBar } from '../audio/PlayerBar';
import { chapterRegistry } from '../exhibit/registry';
import { Home } from '../exhibit/Home';
import { Song } from '../exhibit/Song';
import { AudioLines, Disc3, Map, Info, Menu, X } from 'lucide-react';
import { ActivePill } from '../components/fx/ExhibitMotion';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { SmoothScroll, useScrollEngine } from '../components/SmoothScroll';
import { Arrow } from '../exhibit/shared';
import { motionDuration, motionEase, useSiteMotion } from './motion';
const Credits = lazy(() => import('../exhibit/Credits'));
function SongRoute({ chapter = false }: { chapter?: boolean }) {
  const { songId, moduleId } = useParams();
  const song = useContent().songs.find((s) => s.id === songId);
  if (!song) return <NotFound />;
  const theme = {
    '--accent': `var(--theme-accent,${song.accent})`,
    '--song-accent': `var(--theme-accent,${song.accent})`,
    '--stage-bg': song.regionId === 'teochew' ? 'var(--theme-bg,#120b0d)' : undefined,
    backgroundColor: 'var(--stage-bg)',
    '--accent-secondary': `var(--theme-tone,${song.secondaryAccent || '#ffb020'})`,
  } as CSSProperties;
  if (!chapter)
    return (
      <div style={theme}>
        <Song song={song} />
      </div>
    );
  const config = song.modules.find((m) => m.id === moduleId && m.enabled);
  if (!config) return <NotFound />;
  const Component = chapterRegistry[config.id];
  return (
    <div style={theme}>
      <Component song={song} />
    </div>
  );
}
function NotFound() {
  return (
    <section className="container empty-page">
      <p className="eyebrow">404</p>
      <h1>找不到这一页</h1>
      <Link className="pill" to="/">
        回到首页 <Arrow />
      </Link>
    </section>
  );
}
function RouteScroll({ hash }: { hash: string }) {
  const engine = useScrollEngine();
  const { onRouteReady } = useSiteMotion();
  useLayoutEffect(() => {
    if (!hash) {
      if (engine?.current) engine.current.scrollTo(0, { immediate: true, force: true });
      else window.scrollTo({ top: 0, behavior: 'instant' });
      document.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true });
      onRouteReady();
      return;
    }
    const target = () => {
      const element = document.getElementById(hash.slice(1));
      if (element) element.scrollIntoView({ behavior: 'instant' });
      return Boolean(element);
    };
    const found = target();
    onRouteReady();
    if (found) return;
    const observer = new MutationObserver(() => {
      if (target()) observer.disconnect();
    });
    observer.observe(document.getElementById('main-content')!, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [hash, onRouteReady, engine]);
  return null;
}
function ThemeToggle() {
  const { subscribe, getSnapshot, set } = window.mujicaTheme;
  const light = useSyncExternalStore(subscribe, getSnapshot) === 'light';
  const label = light ? '切换到深色模式' : '切换到亮色模式';
  return (
    <button
      id="theme-toggle"
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => set(light ? 'dark' : 'light')}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {light ? (
          <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          </>
        )}
      </svg>
    </button>
  );
}

export function App() {
  const data = useContent();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  const { reduced, scale, nativeTransition } = useSiteMotion();
  const direction = useScrollDirection(loc.key);
  useEffect(() => {
    setMenu(false);
    const song = data.songs.find((s) => loc.pathname.includes(s.id));
    const chapter = song?.modules.find((m) => loc.pathname.endsWith('/' + m.id));
    document.title = `${chapter?.title || song?.title || (loc.pathname === '/about' ? '资料与来源' : '循声入岭南')} · ${data.site.name}`;
  }, [loc.pathname, loc.hash, data]);
  return (
    <>
      <SmoothScroll>
        <a className="skip-link" href="#main-content">
          跳至主要内容
        </a>
        <header
          className={`site-header ${direction !== 'idle' || menu ? 'solid' : ''}`}
          data-tucked={direction === 'down' && !menu}
        >
          <Link className="brand" to="/" aria-label={`${data.site.name}首页`}>
            <span className="brand-mark" aria-hidden="true">
              <AudioLines size={23} strokeWidth={2.2} />
            </span>
            <span>
              {data.site.name}
              <small>{data.site.english}</small>
            </span>
          </Link>
          <nav
            className={menu ? 'nav-open' : ''}
            id="primary-nav"
            aria-label="主导航"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setMenu(false);
                document.getElementById('menu-toggle')?.focus();
              }
            }}
          >
            {[
              {
                to: '/#atlas',
                label: data.site.copy.navAtlas || '声音地图',
                icon: Map,
                active: loc.pathname === '/',
              },
              {
                to: '/songs',
                label: data.site.copy.navSongs || '歌曲档案',
                icon: Disc3,
                active: loc.pathname.startsWith('/songs'),
              },
              {
                to: '/about',
                label: data.site.copy.navAbout || '关于项目',
                icon: Info,
                active: loc.pathname === '/about',
              },
            ].map(({ to, label, icon: Symbol, active }) => (
              <Link key={to} to={to} aria-current={active ? 'page' : undefined}>
                {active && <ActivePill id="nav-active-pill" />}
                <Symbol size={15} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <button
              id="menu-toggle"
              className="menu-toggle"
              aria-controls="primary-nav"
              aria-expanded={menu}
              aria-label={menu ? '关闭菜单' : '打开菜单'}
              onClick={() => setMenu((v) => !v)}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <AnimatePresence mode="wait" initial={false} custom={{ reduced, nativeTransition }}>
            <motion.div
              key={loc.pathname}
              className="route-page"
              initial={nativeTransition || reduced ? false : 'enter'}
              animate="visible"
              exit="exit"
              variants={{
                enter: { opacity: 0, y: loc.pathname.split('/').length > 3 ? 22 : 12 },
                visible: { opacity: 1, y: 0, transitionEnd: { transform: 'none' } },
                exit: (settings: { reduced: boolean; nativeTransition: boolean }) => ({
                  opacity: settings.nativeTransition ? 1 : 0,
                  y: settings.reduced || settings.nativeTransition ? 0 : -8,
                  transition: {
                    duration: settings.reduced || settings.nativeTransition ? 0 : 0.12 * scale,
                  },
                }),
              }}
              transition={{
                duration: reduced || nativeTransition ? 0 : motionDuration.page * scale,
                ease: motionEase,
              }}
            >
              <Suspense
                fallback={
                  <div className="loading-screen" role="status">
                    正在打开页面…
                  </div>
                }
              >
                <RouteScroll hash={loc.hash} />
                <Routes location={loc}>
                  <Route path="/" element={<Home />} />
                  <Route path="/songs" element={<Home archive />} />
                  <Route path="/songs/:songId" element={<SongRoute />} />
                  <Route path="/songs/:songId/:moduleId" element={<SongRoute chapter />} />
                  <Route path="/about" element={<Credits />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="site-footer">
          <div>
            <Link className="footer-wordmark" to="/">
              {data.site.name}
            </Link>
            <p>{data.site.copy.footerNote}</p>
          </div>
          <div>
            <Link to="/#atlas">
              去声音地图 <Arrow />
            </Link>
            <Link to="/about">
              资料来源与影像署名 <Arrow />
            </Link>
            <small>MUJICA · LANGUAGE / MUSIC / PLACE</small>
          </div>
        </footer>
        <PlayerBar />
      </SmoothScroll>
    </>
  );
}
