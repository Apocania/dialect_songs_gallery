import type { CSSProperties } from 'react';
export type IconName =
  | 'search'
  | 'arrow'
  | 'arrowUp'
  | 'headphones'
  | 'book'
  | 'pin'
  | 'menu'
  | 'close'
  | 'filter'
  | 'grid'
  | 'list'
  | 'play'
  | 'pause'
  | 'wave'
  | 'spark'
  | 'reset';
const paths: Record<IconName, string> = {
  spark: 'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',
  reset: 'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  arrowUp: 'M5 19 19 5M5 5h14v14',
  headphones:
    'M4 14v-3a8 8 0 0 1 16 0v3M4 13h3v8H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Zm16 0h-3v8h3a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2Z',
  book: 'M12 5v16M12 5C9 2 5 3 2 4v16c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-2-10 1Z',
  pin: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'm6 6 12 12M6 18 18 6',
  filter: 'M3 6h18M6 12h12M9 18h6',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  play: 'm8 4 12 8-12 8Z',
  pause: 'M8 4v16M16 4v16',
  wave: 'M3 10v4M7 6v12M12 2v20M17 7v10M21 10v4',
};
export function Icon({
  name,
  size = 20,
  style,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
