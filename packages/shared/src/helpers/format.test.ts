import { describe, expect, it } from 'vitest';
import {
  enumLabel,
  formatDurationMmSs,
  formatIndonesianDate,
  isBatteryStorageOverdue,
  slugifyTitle,
} from './format.js';

describe('shared format helpers', () => {
  it('formats dates in Indonesian short format matching PRD example', () => {
    expect(formatIndonesianDate(new Date(2026, 11, 24, 10, 0, 0))).toBe('Kamis, 24 Des 2026');
    expect(formatIndonesianDate('invalid')).toBe('-');
  });

  it('formats duration seconds as mm:ss', () => {
    expect(formatDurationMmSs(0)).toBe('00:00');
    expect(formatDurationMmSs(1840)).toBe('30:40');
    expect(formatDurationMmSs(null)).toBe('-');
  });

  it('flags CHARGED batteries strictly older than 72 hours', () => {
    const now = new Date('2026-12-24T12:00:00Z');
    expect(isBatteryStorageOverdue('CHARGED', '2026-12-21T13:00:00Z', now)).toBe(false); // 71h
    expect(isBatteryStorageOverdue('CHARGED', '2026-12-21T12:00:00Z', now)).toBe(false); // exactly 72h
    expect(isBatteryStorageOverdue('CHARGED', '2026-12-21T11:59:00Z', now)).toBe(true); // >72h
    expect(isBatteryStorageOverdue('STORAGE', '2026-12-01T00:00:00Z', now)).toBe(false);
    expect(isBatteryStorageOverdue('CHARGED', null, now)).toBe(false);
  });

  it('turns enum values into title-case labels', () => {
    expect(enumLabel('NEEDS_REVIEW')).toBe('Needs Review');
    expect(enumLabel('DRAFT')).toBe('Draft');
  });

  it('slugifies titles safely', () => {
    expect(slugifyTitle('ArduPlane Auto-Tune 2026!')).toBe('arduplane-auto-tune-2026');
  });
});
