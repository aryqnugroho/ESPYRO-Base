import { describe, expect, it, vi } from 'vitest';
import { clearDraft, DRAFT_TTL_MS, readDraft, saveDraft } from './checklistDraft';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

describe('Pre-flight checklist draft', () => {
  it('keeps ticks per account until they expire or are cleared', () => {
    saveDraft('u1', 'af1', { a: true }, 1000);
    expect(readDraft('u1', 1000 + DRAFT_TTL_MS - 1)).toMatchObject({ airframeId: 'af1', checked: { a: true } });
    expect(readDraft('u1', 1000 + DRAFT_TTL_MS)).toBeNull();
    expect(readDraft('u2', 1000)).toBeNull();
    clearDraft('u1');
    expect(readDraft('u1', 1000)).toBeNull();
  });

  it('treats a damaged entry as no draft', () => {
    store.set('espyro_preflight_u1', '{oops');
    expect(readDraft('u1')).toBeNull();
  });
});
