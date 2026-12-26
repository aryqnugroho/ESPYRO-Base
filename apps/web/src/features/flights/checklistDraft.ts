/** Ticks of an unfinished pre-flight, so a reload or a killed tab does not lose them. */

export interface ChecklistDraft {
  airframeId: string;
  checked: Record<string, boolean>;
  savedAt: number;
}

// Old ticks must not count for a later flight.
export const DRAFT_TTL_MS = 2 * 60 * 60 * 1000;

const keyFor = (userId: string) => `espyro_preflight_${userId}`;

export function readDraft(userId: string, now = Date.now()): ChecklistDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(keyFor(userId)) ?? 'null') as ChecklistDraft | null;
    return draft && now - draft.savedAt < DRAFT_TTL_MS ? draft : null;
  } catch {
    return null; // storage blocked or unreadable: start unticked
  }
}

export function saveDraft(userId: string, airframeId: string, checked: Record<string, boolean>, now = Date.now()) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ airframeId, checked, savedAt: now }));
  } catch {
    // Storage full or blocked: the ticks still live on the page.
  }
}

export function clearDraft(userId: string) {
  try {
    localStorage.removeItem(keyFor(userId));
  } catch {
    // Nothing was stored either.
  }
}
