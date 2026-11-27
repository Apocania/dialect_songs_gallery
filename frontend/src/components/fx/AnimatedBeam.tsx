import { useLayoutEffect, useRef, useState } from 'react';
import { useSiteMotion } from '../../app/motion';
import type { ExhibitSong } from '../../content/types';

export function AnimatedBeam({ groups, zoom }: { groups: ExhibitSong[][]; zoom: number }) {
  const svg = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<{ id: string; d: string; color: string }[]>([]);
  const { reduced } = useSiteMotion();
  useLayoutEffect(() => {
    const layer = svg.current!,
      atlas = layer.parentElement!;
    function measure() {
      const box = layer.getBoundingClientRect();
      const lines = groups.flatMap((group) => {
        const pin = atlas.querySelector<SVGElement>(`[data-song-id="${CSS.escape(group[0].id)}"]`);
        if (!pin) return [];
        const start = pin.getBoundingClientRect();
        const x1 = start.left + start.width / 2 - box.left,
          y1 = start.bottom - box.top;
        return group.flatMap((song) => {
          const dot = atlas.querySelector(`[data-atlas-entry="${CSS.escape(song.id)}"] .live-dot`);
          if (!dot) return [];
          const dest = dot.getBoundingClientRect();
          const x2 = dest.left + dest.width / 2 - box.left,
            y2 = dest.top + dest.height / 2 - box.top;
          const mid = y1 + (y2 - y1) * 0.6;
          return [
            {
              id: song.id,
              color: song.accent,
              d: `M ${x1},${y1} C ${x1},${mid} ${x2},${mid} ${x2},${y2}`,
            },
          ];
        });
      });
      setPaths(lines);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(atlas);
    observer.observe(atlas.querySelector('.map-canvas')!);
    observer.observe(atlas.querySelector('.map-song-list')!);
    return () => observer.disconnect();
  }, [groups, zoom]);
  return (
    <svg className="atlas-connections" ref={svg} aria-hidden="true">
      {paths.map((p) => (
        <g key={p.id} fill="none" stroke={p.color}>
          <path d={p.d} opacity=".24" />
          {!reduced && <path className="beam-trace" d={p.d} pathLength="100" />}
        </g>
      ))}
    </svg>
  );
}
