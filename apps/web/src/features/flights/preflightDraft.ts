/** An unfinished pre-flight, so a reload or a killed tab does not lose it. */

export interface PreflightDraft {
  airframeId: string;
  batteryId: string;
  motorId: string;
  propellerId: string;
  missionTitle: string;
  flightDate: string;
  voltagePre: string;
  flightNotes: string;
  /** Kept so that sending again after a reload cannot create a second flight. */
  clientUuid: string;
  checked: Record<string, boolean>;
  savedAt: number;
}

// Old ticks must not count for a later flight.
export const DRAFT_TTL_MS = 2 * 60 * 60 * 1000;

const keyFor = (userId: string) => `espyro_preflight_${userId}`;

export function readDraft(userId: string, now = Date.now()): PreflightDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(keyFor(userId)) ?? 'null') as PreflightDraft | null;
    // clientUuid is missing from entries that held ticks only
    return draft?.clientUuid && now - draft.savedAt < DRAFT_TTL_MS ? draft : null;
  } catch {
    return null; // storage blocked or unreadable: start empty
  }
}

export function saveDraft(userId: string, draft: Omit<PreflightDraft, 'savedAt'>, now = Date.now()) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ ...draft, savedAt: now }));
  } catch {
    // Storage full or blocked: the entries still live on the page.
  }
}

export function clearDraft(userId: string) {
  try {
    localStorage.removeItem(keyFor(userId));
  } catch {
    // Nothing was stored either.
  }
}
