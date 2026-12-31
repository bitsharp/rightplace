// Optional hours of a night created on the map. A spot lives one night (06:00 → 06:00), so
// inside the form a time is just "minutes since 06:00": it grows through midnight and needs no date or time zone.
// The server (private.valid_spot_hours) stays the authority, with the city's clock.
export type SpotHours = { startsAt: string | null; endsAt: string | null };
export type HoursDraft = { start: number | null; end: number | null };

export const STEP_MINUTES = 30;
const DAY_MINUTES = 24 * 60;
const NIGHT_START = 6 * 60;
// 06:00 of the next morning: the latest end. The latest start is one step earlier.
const NIGHT_MINUTES = DAY_MINUTES;
const LAST_START = NIGHT_MINUTES - STEP_MINUTES;
const USUAL_START = 21 * 60 - NIGHT_START;
const USUAL_LENGTH = 3 * 60;

export const NO_HOURS: HoursDraft = { start: null, end: null };

export function nightMinute(now: Date): number {
  const wall = now.getHours() * 60 + now.getMinutes();
  return (wall - NIGHT_START + DAY_MINUTES) % DAY_MINUTES;
}

export function clockOf(minute: number): string {
  const wall = (minute + NIGHT_START) % DAY_MINUTES;
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(Math.floor(wall / 60))}:${two(wall % 60)}`;
}

const nextStep = (minute: number) => (Math.floor(minute / STEP_MINUTES) + 1) * STEP_MINUTES;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// The end comes after the start and is never already passed.
const firstEnd = (start: number | null, now: Date) =>
  Math.max(nextStep(nightMinute(now)), start === null ? 0 : start + STEP_MINUTES);

const withStart = (draft: HoursDraft, start: number, now: Date): HoursDraft => ({
  start,
  // A start moved past the end carries the end along, so the pair is always valid.
  end: draft.end === null ? null : Math.max(draft.end, firstEnd(start, now)),
});

// 21:00, or the next half hour once 21:00 has passed.
export const addStart = (draft: HoursDraft, now: Date): HoursDraft =>
  withStart(draft, clamp(nextStep(nightMinute(now)), USUAL_START, LAST_START), now);

export function addEnd(draft: HoursDraft, now: Date): HoursDraft {
  const from = draft.start ?? Math.max(nextStep(nightMinute(now)), USUAL_START);
  return { ...draft, end: clamp(from + USUAL_LENGTH, firstEnd(draft.start, now), NIGHT_MINUTES) };
}

export const removeStart = (draft: HoursDraft): HoursDraft => ({ ...draft, start: null });
export const removeEnd = (draft: HoursDraft): HoursDraft => ({ ...draft, end: null });

export function shiftStart(draft: HoursDraft, minutes: number, now: Date): HoursDraft {
  if (draft.start === null) return draft;
  return withStart(draft, clamp(draft.start + minutes, 0, LAST_START), now);
}

export function shiftEnd(draft: HoursDraft, minutes: number, now: Date): HoursDraft {
  if (draft.end === null) return draft;
  const end = clamp(draft.end + minutes, firstEnd(draft.start, now), NIGHT_MINUTES);
  return { ...draft, end };
}

export const hoursOf = ({ start, end }: HoursDraft): SpotHours => ({
  startsAt: start === null ? null : clockOf(start),
  endsAt: end === null ? null : clockOf(end),
});

// From a server row: absent on a database not yet migrated, null without hours.
export function parseSpotHours(
  startsAt: string | null | undefined,
  endsAt: string | null | undefined,
): SpotHours | undefined {
  if (!startsAt && !endsAt) return undefined;
  return { startsAt: startsAt ?? null, endsAt: endsAt ?? null };
}
