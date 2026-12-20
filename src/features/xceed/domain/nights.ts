import { isTonight } from '@/features/creator/domain/eventRow';
import type { ExternalEvent } from '@/features/explore/domain/types';
import type { HotSpotVenue } from '@/features/map/domain/mapLayers';
import type { LatLng } from '@/features/profile/domain/coarsen';

export type XceedSpotPlacement = { event: ExternalEvent; lat: number; lng: number };

// Where a tap on an Xceed night leads: its venue page when we know the venue, else the night's own page.
export type XceedTarget =
  | { kind: 'venue'; venueId: string; point: LatLng | null }
  | { kind: 'event'; eventId: string; point: LatLng | null };

const isCoordinate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

// A copy saved by an older version may lack the coordinates: a point is drawn only with two real numbers.
const pointOf = (event: ExternalEvent): LatLng | null =>
  isCoordinate(event.lat) && isCoordinate(event.lng) ? { lat: event.lat, lng: event.lng } : null;

// Every venue with an upcoming Xceed night is a dot on the map (Luca, Dec 20): one per venue, for its first night
// (the list comes ordered by start). A venue that already has a hot spot gets no dot of its own: in the same purple
// it vanished under the hot spot, so the hot spot carries a badge instead (withXceedBadges).
export function placeXceedSpots(
  events: readonly ExternalEvent[],
  hotSpotVenueIds: ReadonlySet<string>,
): XceedSpotPlacement[] {
  const placed = new Set<string>();
  return events.flatMap((event) => {
    const point = pointOf(event);
    if (!point) return [];
    if (event.venueId && hotSpotVenueIds.has(event.venueId)) return [];
    const key = event.venueId ?? `${point.lat}:${point.lng}`;
    if (placed.has(key)) return [];
    placed.add(key);
    return [{ event, ...point }];
  });
}

// The hot spots of the venues with an upcoming Xceed night, marked for the badge on their edge.
export function withXceedBadges<T extends HotSpotVenue>(
  hotSpots: readonly T[],
  events: readonly ExternalEvent[],
): T[] {
  const venues = new Set(events.flatMap((event) => (event.venueId ? [event.venueId] : [])));
  return hotSpots.map((spot) => ({ ...spot, hasXceed: venues.has(spot.venueId) }));
}

// The night the venue page shows: the one chosen (from the event strip), else tonight's at this venue.
export function venueXceedNight(
  events: readonly ExternalEvent[],
  venueId: string,
  eventId: string | undefined,
  now: Date,
  timeZone: string,
): ExternalEvent | null {
  const here = events.filter((event) => event.venueId === venueId);
  if (eventId) return here.find((event) => event.eventId === eventId) ?? null;
  return here.find((event) => isTonight(event.startsAt, now, timeZone)) ?? null;
}

export function xceedTarget(event: ExternalEvent): XceedTarget {
  const point = pointOf(event);
  return event.venueId
    ? { kind: 'venue', venueId: event.venueId, point }
    : { kind: 'event', eventId: event.eventId, point };
}

// "23:00 – 05:00" on the city's clock.
export function xceedTimes(event: ExternalEvent, locale: string, timeZone: string): string {
  const clock = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(iso));
  const start = clock(event.startsAt);
  return event.endsAt ? `${start} – ${clock(event.endsAt)}` : start;
}
