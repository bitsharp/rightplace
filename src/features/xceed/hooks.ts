import { useMemo } from 'react';

import { useExternalEvents } from '@/features/explore/hooks';
import { useCurrentCity } from '@/features/map/useCurrentCity';

import { venueXceedNight } from './domain/nights';

// The Xceed night a venue page shows: the one chosen from the strip or the map, else tonight's (same cached list
// the map and the strip read).
export function useVenueXceedNight(venueId: string, eventId: string | undefined, timeZone: string) {
  const events = useExternalEvents(useCurrentCity());
  return useMemo(
    () => venueXceedNight(events.data ?? [], venueId, eventId, new Date(), timeZone),
    [events.data, venueId, eventId, timeZone],
  );
}

// One night by id, for the page of a night whose venue we do not know.
export function useXceedNight(eventId: string) {
  const events = useExternalEvents(useCurrentCity());
  return {
    event: events.data?.find((event) => event.eventId === eventId) ?? null,
    isLoading: events.isLoading,
  };
}
