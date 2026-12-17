// Up to 5 changes every 7 days after onboarding (Luca, Dec 2026), mirroring private.count_handle_change.
export const HANDLE_CHANGES_PER_WINDOW = 5;
export const HANDLE_WINDOW_DAYS = 7;
const MIN_LENGTH = 3;
const MAX_LENGTH = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

// Handles generated before the free choice could reach 23 characters: they stay valid wherever one is read.
const HANDLE_SHAPE = /^[a-z][a-z0-9._]{1,22}[a-z0-9]$/;

export type HandleFormatError =
  'tooShort' | 'tooLong' | 'badChars' | 'badStart' | 'badEnd' | 'doubleDot';
export type HandleValidation = { ok: true } | { ok: false; error: HandleFormatError };

export function formatHandle(handle: string): string {
  return handle.startsWith('@') ? handle : `@${handle}`;
}

// Applied while typing: the field shows the @ itself, so a typed one is dropped (one only: "@@x" stays wrong).
export function normalizeHandle(typed: string): string {
  return typed.replace(/\s+/g, '').replace(/^@/, '').toLowerCase();
}

// One rule, mirrored by private.is_valid_handle in SQL (same test cases): the server has the last word.
export function validateHandle(handle: string): HandleValidation {
  if (!/^[a-z0-9._]*$/.test(handle)) return { ok: false, error: 'badChars' };
  if (handle.length < MIN_LENGTH) return { ok: false, error: 'tooShort' };
  if (handle.length > MAX_LENGTH) return { ok: false, error: 'tooLong' };
  if (!/^[a-z]/.test(handle)) return { ok: false, error: 'badStart' };
  if (!/[a-z0-9]$/.test(handle)) return { ok: false, error: 'badEnd' };
  if (handle.includes('..')) return { ok: false, error: 'doubleDot' };
  return { ok: true };
}

// For handles that come from outside (deep links) or from the server: shape only, not the creation rules.
export function isHandleShaped(handle: string): boolean {
  return HANDLE_SHAPE.test(handle) && !handle.includes('..');
}

export type HandleWindow = { windowStartedAt: string | null; windowChanges: number };

function windowEnd(state: HandleWindow): Date | null {
  if (state.windowStartedAt === null) return null;
  return new Date(new Date(state.windowStartedAt).getTime() + HANDLE_WINDOW_DAYS * DAY_MS);
}

// Changes still allowed now: a window that has ended counts as a fresh one.
export function remainingHandleChanges(state: HandleWindow, now: Date): number {
  const end = windowEnd(state);
  if (end === null || end <= now) return HANDLE_CHANGES_PER_WINDOW;
  return Math.max(0, HANDLE_CHANGES_PER_WINDOW - state.windowChanges);
}

// null when the handle can be changed now; otherwise when the 7-day window with its 5 changes ends.
export function nextHandleChangeAt(state: HandleWindow, now: Date): Date | null {
  if (remainingHandleChanges(state, now) > 0) return null;
  return windowEnd(state);
}
