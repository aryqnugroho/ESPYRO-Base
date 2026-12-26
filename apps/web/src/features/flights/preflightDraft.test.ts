import { describe, expect, it, vi } from 'vitest';
import { clearDraft, DRAFT_TTL_MS, readDraft, saveDraft } from './preflightDraft';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

const draft = {
  airframeId: 'af1',
  batteryId: 'b1',
  motorId: '',
  propellerId: '',
  missionTitle: 'Range test',
  flightDate: '2026-12-26',
  voltagePre: '24.8',
  flightNotes: '',
  clientUuid: 'c1',
  checked: { a: true },
};

describe('Pre-flight draft', () => {
  it('keeps the entries per account until they expire or are cleared', () => {
    saveDraft('u1', draft, 1000);
    expect(readDraft('u1', 1000 + DRAFT_TTL_MS - 1)).toMatchObject(draft);
    expect(readDraft('u1', 1000 + DRAFT_TTL_MS)).toBeNull();
    expect(readDraft('u2', 1000)).toBeNull();
    clearDraft('u1');
    expect(readDraft('u1', 1000)).toBeNull();
  });

  it('ignores a damaged entry and one that held ticks only', () => {
    store.set('espyro_preflight_u1', '{oops');
    expect(readDraft('u1')).toBeNull();
    store.set('espyro_preflight_u1', JSON.stringify({ airframeId: 'af1', checked: {}, savedAt: Date.now() }));
    expect(readDraft('u1')).toBeNull();
  });
});
