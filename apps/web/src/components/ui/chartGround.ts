import { createContext, useContext, useEffect, type CSSProperties } from 'react';

/**
 * Smooth, edge-safe tile-fraction pan stops (x, y) within [-0.5, +0.5].
 * Consecutive navbar routes and tabs glide along a weighted arc (~190–330px on desktop)
 * instead of whipping across the screen, while keeping stars visible on 1440px and 390px.
 * Stop 0 keeps Dashboard (/) pixel-identical to the original centered layout.
 */
export const GROUND_STOPS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, 0.28],
  [-0.28, 0.28],
  [-0.48, 0],
  [-0.48, -0.28],
  [-0.48, -0.48],
  [-0.24, -0.4],
  [0.04, -0.4],
  [0, -0.16],
  [0.2, -0.4],
];

export function groundStopForPath(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname === '/flights') return 1;
  if (pathname.startsWith('/flights/')) return 8;
  if (pathname === '/batteries') return 2;
  if (pathname.startsWith('/batteries/')) return 8;
  if (pathname === '/knowledge') return 3;
  if (pathname.startsWith('/knowledge/')) return 4;
  if (pathname === '/crew') return 5;
  if (pathname === '/settings') return 6;
  if (pathname === '/profile') return 7;
  if (pathname === '/register') return 9;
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
