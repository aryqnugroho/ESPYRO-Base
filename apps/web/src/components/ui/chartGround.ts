import { createContext, useContext, useEffect, type CSSProperties } from 'react';

/**
 * Tile-fraction pan stops (x, y) within [-0.5, +0.5] so every star and contour
 * stays covered inside the expanded .chart-ground::before canvas on all scroll depths.
 * Stop 0 keeps Dashboard (/) pixel-identical to the original centered layout.
 */
export const GROUND_STOPS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-0.48, -0.4],
  [0.48, 0.32],
  [-0.28, 0.32],
  [0.04, -0.4],
  [0.48, 0],
  [-0.48, 0],
  [0.04, 0.32],
  [0.4, -0.32],
];

export function groundStopForPath(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname === '/flights') return 1;
  if (pathname.startsWith('/flights/')) return 8;
  if (pathname === '/batteries') return 2;
  if (pathname.startsWith('/batteries/')) return 7;
  if (pathname === '/knowledge') return 3;
  if (pathname.startsWith('/knowledge/')) return 4;
  if (pathname === '/crew') return 5;
  if (pathname === '/settings' || pathname === '/register') return 6;
  if (pathname === '/profile') return 7;
  return 0;
}

export function groundStyle(stopIndex: number): CSSProperties {
  const len = GROUND_STOPS.length;
  const idx = ((stopIndex % len) + len) % len;
  const [x, y] = GROUND_STOPS[idx]!;
  return { '--ground-x': String(x), '--ground-y': String(y) } as CSSProperties;
}

export const GroundShiftContext = createContext<((tabIndex: number) => void) | null>(null);

export function useGroundTabShift(index: number) {
  const setTabIndex = useContext(GroundShiftContext);
  useEffect(() => {
    if (!setTabIndex || index < 0) return;
    setTabIndex(index);
  }, [setTabIndex, index]);
}
