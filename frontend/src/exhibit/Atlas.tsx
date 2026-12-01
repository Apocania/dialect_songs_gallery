import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { motionDuration, motionEase, useSiteMotion } from '../app/motion';
import { geoMercator, geoPath } from 'd3-geo';
import type { FeatureCollection } from 'geojson';
import { Link } from 'react-router-dom';
import { useContent } from '../content/ContentProvider';
import { Icon } from '../components/Icon';
import { Arrow, Art } from './shared';
import { ActivePill } from '../components/fx/ExhibitMotion';
import { AnimatedBeam } from '../components/fx/AnimatedBeam';
import { ListenButton } from '../audio/ListenButton';
export default function Atlas() {
  const { enterSong, reduced, scale } = useSiteMotion();
  const { songs, regions } = useContent();
  const previewId = useId();
  const canvas = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warmed = useRef(new Set<string>());
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [previewPosition, setPreviewPosition] = useState<CSSProperties>({});
  const active = expanded ?? hovered ?? focused;

  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  const closePreview = useCallback(() => {
    cancelClose();
    setHovered(null);
    setFocused(null);
    setExpanded(null);
  }, [cancelClose]);
  function scheduleClose() {
    cancelClose();
    // Allow the pointer to cross the small gap into the interactive preview.
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null;
      setHovered(null);
    }, 180);
  }
  function preparePreview(id: string, marker: Element) {
    cancelClose();
    const box = marker.getBoundingClientRect();
    const bounds = canvas.current!.getBoundingClientRect();
    const width = Math.min(270, bounds.width - 64);
    const visibleBottom = Math.min(bounds.height - 8, innerHeight - bounds.top - 12);
    const visibleTop = Math.max(8, 96 - bounds.top);
    const below = box.bottom - bounds.top + 12;
    const above = box.top - bounds.top - 12;
    const expectedHeight = Math.min(
      240,
      (clusters.find((group) => group[0].id === id)?.length || 1) * 92 + 40,
    );
    const placeAbove =
      visibleBottom - below < expectedHeight && above - visibleTop > visibleBottom - below;
    setPreviewPosition({
      width,
      left: Math.max(8, Math.min(bounds.width - width - 56, box.left - bounds.left - 110)),
      top: placeAbove ? above : below,
      translate: placeAbove ? '0 -100%' : 'none',
      maxHeight: Math.max(
        80,
        Math.min(240, placeAbove ? above - visibleTop : visibleBottom - below),
      ),
    });
    const song = songs.find((item) => item.id === id);
    if (song && !warmed.current.has(id)) {
      warmed.current.add(id);
      const image = new Image();
      image.src = matchMedia('(max-width: 640px)').matches
        ? song.hero.mobile || song.hero.src
        : song.hero.src;
    }
  }
  function togglePreview(id: string, marker: Element) {
    if (expanded === id) closePreview();
    else {
      preparePreview(id, marker);
      setExpanded(id);
    }
  }
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.map-pin,.map-preview'))
        closePreview();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (event.target instanceof Element && event.target.closest('.map-preview'))
          canvas.current
            ?.querySelector<SVGElement>('.map-pin[aria-expanded="true"]')
            ?.focus({ preventScroll: true });
        closePreview();
      }
    };
    const onResize = () => closePreview();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      cancelClose();
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [cancelClose, closePreview]);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [zoom, setZoom] = useState(1);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    setFailed(false);
    fetch('/assets/lingnan.geojson', { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setGeo)
      .catch((e) => {
        if (e.name !== 'AbortError') setFailed(true);
      });
    return () => ctrl.abort();
  }, [retry]);
  const projection = useMemo(
    () => geoMercator().center([111.8, 23.1]).scale(3100).translate([490, 260]),
    [],
  );
  const path = geoPath(projection);
  const visible = useMemo(
    () => songs.filter((s) => filter === 'all' || s.regionId === filter),
    [songs, filter],
  );
  // Bin nearby songs in projected screen space; a cluster previews all of its songs.
  const clusters = useMemo(() => {
    const groups = new Map<string, typeof songs>();
    visible.forEach((s) => {
      const p = projection(s.coordinates)!;
      const key = `${Math.round((p[0] * zoom) / 42)}:${Math.round((p[1] * zoom) / 42)}`;
      groups.set(key, [...(groups.get(key) || []), s]);
    });
    return [...groups.values()];
  }, [visible, zoom, projection]);
  const selectedGroup = clusters.find((group) => group[0].id === active);
  return (
    <div className="atlas">
      <div className="map-toolbar">
        <div className="filter-pills" role="group" aria-label="语言筛选">
          <button
            aria-pressed={filter === 'all'}
            onClick={() => {
              setFilter('all');
              closePreview();
            }}
          >
            {filter === 'all' && <ActivePill id="atlas-filter-pill" />}
            <span>全部乡音</span>
          </button>
          {regions.map((r) => (
            <button
              key={r.id}
              aria-pressed={filter === r.id}
              onClick={() => {
                setFilter(r.id);
                closePreview();
              }}
            >
              {filter === r.id && <ActivePill id="atlas-filter-pill" />}
              <i style={{ background: r.color }} aria-hidden="true" />
              <span>{r.name}</span>
            </button>
          ))}
        </div>
        <span className="map-coordinate">23° N · 113° E</span>
      </div>
      <div className="map-canvas" ref={canvas}>
        <svg
          viewBox="0 0 980 560"
          role="group"
          aria-label="岭南声音地图，点击语言区域上的声音标记探索歌曲"
        >
          <defs>
            <filter id="coast-glow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="2"
                floodColor="#00e5c0"
                floodOpacity=".48"
              />
            </filter>
            <pattern id="mapgrid" width="45" height="45" patternUnits="userSpaceOnUse">
              <path d="M 45 0 L 0 0 0 45" fill="none" stroke="currentColor" strokeWidth=".5" />
            </pattern>
            <radialGradient id="mapglow">
              <stop stopColor="#00f0b5" stopOpacity=".14" />
              <stop offset="1" stopColor="#00f0b5" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="980" height="560" fill="url(#mapgrid)" opacity=".15" />
          <ellipse cx="650" cy="260" rx="310" ry="250" fill="url(#mapglow)" />
          <g transform={`translate(${490 * (1 - zoom)} ${280 * (1 - zoom)}) scale(${zoom})`}>
            {geo?.features.map((f, i) => (
              <path key={i} d={path(f) || ''} className="province" />
            ))}
            {[
              ['广西', 108.8, 24.4],
              ['广东', 113.7, 24],
              ['海南', 109.7, 19.3],
              ['香港', 114.17, 22.28],
              ['澳门', 113.55, 22.15],
            ].map(([label, lon, lat]) => {
              const p = projection([Number(lon), Number(lat)])!;
              return (
                <text key={label} x={p[0]} y={p[1]} className="province-label">
                  {label}
                </text>
              );
            })}
            {regions.map((r) => {
              const p = projection(r.coordinates)!;
              return (
                <g key={r.id} className={`language-region ${filter === r.id ? 'selected' : ''}`}>
                  <g
                    transform={`translate(${p[0]} ${p[1]})`}
                    style={{ color: `var(--map-${r.id},${r.color})` }}
                  >
                    <circle r="23" fill="currentColor" opacity=".08" />
                    <circle className="region-wave" r="18" fill="none" stroke="currentColor" />
                    <circle r="7" fill="none" stroke="currentColor" opacity=".65" />
                    <circle r="2.5" fill="currentColor" />
                  </g>
                  <text x={p[0]} y={p[1] + 40} fill={`var(--map-${r.id},${r.color})`}>
                    {r.name}
                  </text>
                </g>
              );
            })}
            {clusters.map((group, i) => {
              const p = projection(group[0].coordinates)!;
              const s = group[0];
              return (
                <g
                  key={s.id}
                  style={{ '--pin-color': s.accent } as CSSProperties}
                  transform={`translate(${p[0]} ${p[1]})`}
                >
                  <circle
                    className="pulse-ring"
                    r="27"
                    style={{ animationDelay: `${i * -0.7}s` }}
                  />

                  <g
                    className="map-pin"
                    data-song-id={s.id}
                    role="button"
                    tabIndex={0}
                    aria-label={
                      group.length > 1 ? `${group.length} 首歌曲，展开列表` : `探索${s.title}`
                    }
                    aria-expanded={active === s.id}
                    aria-controls={active === s.id ? previewId : undefined}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'touch') return;
                      preparePreview(s.id, e.currentTarget);
                      setHovered(s.id);
                    }}
                    onPointerLeave={scheduleClose}
                    onPointerCancel={closePreview}
                    onFocus={(e) => {
                      if (!e.currentTarget.matches(':focus-visible')) return;
                      preparePreview(s.id, e.currentTarget);
                      setFocused(s.id);
                    }}
                    onBlur={(e) => {
                      if (
                        !(e.relatedTarget instanceof Element) ||
                        !e.relatedTarget.closest('.map-preview')
                      )
                        setFocused(null);
                    }}
                    onClick={(e) => {
                      if (group.length === 1 && matchMedia('(hover: hover)').matches) {
                        closePreview();
                        enterSong(s.id, e.currentTarget);
                      } else {
                        togglePreview(s.id, e.currentTarget);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) &&
                        active === s.id
                      ) {
                        const next = canvas.current?.querySelector<HTMLElement>('.map-preview a');
                        if (next) {
                          e.preventDefault();
                          next.focus({ preventScroll: true });
                        }
                        return;
                      }
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (group.length === 1) {
                          closePreview();
                          enterSong(s.id, e.currentTarget);
                        } else {
                          togglePreview(s.id, e.currentTarget);
                        }
                      }
                    }}
                  >
                    <circle r="26" fill="transparent" aria-hidden="true" />
                    <circle className="pin-ring" r="20" />
                    <circle className="pin-core" r="13" />
                    <text y="5" textAnchor="middle">
                      {group.length > 1 ? group.length : '♫'}
                    </text>
                  </g>
                  {active === s.id && (
                    <g className="map-svg-label" pointerEvents="none">
                      <rect x="-66" y="-65" width="132" height="30" rx="15" />
                      <text y="-45" textAnchor="middle">
                        {s.title}
                      </text>
                      <text className="map-place-label" y="-73" textAnchor="middle">
                        {(s.location || '').split('·')[0].trim()}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
          <text x="52" y="500" className="sea-label">
            南 海 / SOUTH CHINA SEA
          </text>
          <text x="900" y="65" className="compass">
            N ↑
          </text>
        </svg>
        <div className="map-zoom">
          <button
            aria-label="放大地图"
            disabled={zoom >= 1.6}
            onClick={() => {
              closePreview();
              setZoom((z) => Math.min(1.6, z + 0.2));
            }}
          >
            ＋
          </button>
          <button
            aria-label="缩小地图"
            disabled={zoom <= 0.8}
            onClick={() => {
              closePreview();
              setZoom((z) => Math.max(0.8, z - 0.2));
            }}
          >
            －
          </button>
          <button
            aria-label="重置地图"
            onClick={() => {
              closePreview();
              setZoom(1);
            }}
          >
            <Icon name="reset" size={14} />
          </button>
        </div>
        <div className="map-hint">
          {failed ? (
            <button onClick={() => setRetry((v) => v + 1)}>重新加载地图</button>
          ) : !geo ? (
            '正在载入底图…'
          ) : (
            '点歌曲标记试听'
          )}
        </div>
        <AnimatePresence>
          {selectedGroup && (
            <motion.div
              key={selectedGroup[0].id}
              id={previewId}
              className="map-preview"
              style={previewPosition}
              initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduced ? 0 : 4, pointerEvents: 'none' }}
              transition={{
                duration: reduced ? 0 : motionDuration.feedback * scale,
                ease: motionEase,
              }}
              onPointerEnter={cancelClose}
              onPointerLeave={scheduleClose}
              onPointerCancel={closePreview}
              onFocus={() => setFocused(selectedGroup[0].id)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setFocused(null);
                  setExpanded(null);
                }
              }}
            >
              <button
                className="map-preview-close"
                aria-label="关闭歌曲预览"
                onClick={() => {
                  const marker = canvas.current?.querySelector<SVGElement>(
                    `[data-song-id="${selectedGroup[0].id}"]`,
                  );
                  marker?.focus({ preventScroll: true });
                  closePreview();
                }}
              >
                ×
              </button>
              {selectedGroup.map((selected) => (
                <div className="preview-track" key={selected.id}>
                  <Art art={selected.hero} />
                  <div>
                    <small>
                      {selected.dialect} · {selected.artist}
                    </small>
                    <Link
                      to={`/songs/${selected.id}`}
                      onClick={(e) => {
                        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                          return;
                        e.preventDefault();
                        const marker = canvas.current?.querySelector(
                          `[data-song-id="${selectedGroup[0].id}"]`,
                        );
                        enterSong(selected.id, marker || e.currentTarget);
                        closePreview();
                      }}
                    >
                      {selected.title}
                      <Arrow />
                    </Link>
                    <ListenButton song={selected} label="试听 5 秒" brief />
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="map-song-list" aria-live="polite">
        {visible.length ? (
          visible.map((s) => (
            <Link to={`/songs/${s.id}`} key={s.id} data-atlas-entry={s.id}>
              <span className="live-dot" />
              {s.title}
              <small>
                {s.dialect} / {s.artist}
              </small>
              <Arrow />
            </Link>
          ))
        ) : (
          <p>这个区域还没收录歌曲。换一种乡音听听。</p>
        )}
      </div>
      <div className="map-bottom">
        <p>
          标记按各地通行的方言排列。<Link to="/about">地图与署名 ↗</Link>
        </p>
        <span>{visible.length} 首歌</span>
      </div>
      <AnimatedBeam groups={clusters} zoom={zoom} />
    </div>
  );
}
