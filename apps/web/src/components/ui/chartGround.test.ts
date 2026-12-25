import { describe, expect, it } from 'vitest';
import { GROUND_STOPS, groundStopForPath, groundStyle } from './chartGround';

describe('chartGround', () => {
  it('keeps every stop within half a tile so the expanded background covers all edges', () => {
    for (const [x, y] of GROUND_STOPS) {
      expect(x).toBeGreaterThanOrEqual(-0.5);
      expect(x).toBeLessThanOrEqual(0.5);
      expect(y).toBeGreaterThanOrEqual(-0.5);
      expect(y).toBeLessThanOrEqual(0.5);
    }
  });

  it('keeps Dashboard at origin (0, 0) and assigns distinct stops to primary routes', () => {
    expect(groundStopForPath('/')).toBe(0);
    expect(GROUND_STOPS[0]).toEqual([0, 0]);

    const primaryPaths = ['/', '/flights', '/batteries', '/knowledge', '/crew', '/settings', '/profile'];
    const stops = primaryPaths.map((p) => groundStopForPath(p));
    expect(new Set(stops).size).toBe(primaryPaths.length);
  });

  it('produces distinct stops across Knowledge and Settings tabs', () => {
    const knowledgeStops = [0, 1].map((i) => (groundStopForPath('/knowledge') + i) % GROUND_STOPS.length);
    expect(new Set(knowledgeStops).size).toBe(2);

    const settingsStops = [0, 1, 2, 3].map((i) => (groundStopForPath('/settings') + i) % GROUND_STOPS.length);
    expect(new Set(settingsStops).size).toBe(4);
  });

  it('keeps adjacent primary navbar transitions smooth without screen-wide jumps', () => {
    const navOrder = ['/', '/flights', '/batteries', '/knowledge', '/crew', '/settings'];
    for (let i = 1; i < navOrder.length; i++) {
      const [x1, y1] = GROUND_STOPS[groundStopForPath(navOrder[i - 1]!)]!;
      const [x2, y2] = GROUND_STOPS[groundStopForPath(navOrder[i]!)]!;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      expect(dist).toBeGreaterThanOrEqual(0.16);
      expect(dist).toBeLessThanOrEqual(0.5);
    }
  });

  it('wraps negative and overflowing stop indices cleanly', () => {
    expect(groundStyle(GROUND_STOPS.length)).toEqual(groundStyle(0));
    expect(groundStyle(-1)).toEqual(groundStyle(GROUND_STOPS.length - 1));
    expect(groundStyle(1)).toEqual({
      '--ground-x': String(GROUND_STOPS[1]![0]),
      '--ground-y': String(GROUND_STOPS[1]![1]),
    });
  });
});
