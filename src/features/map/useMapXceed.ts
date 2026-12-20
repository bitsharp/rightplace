import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';

import { useExternalEvents } from '@/features/explore/hooks';
import type { ExternalEvent } from '@/features/explore/domain/types';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { placeXceedSpots, withXceedBadges, xceedTarget } from '@/features/xceed/domain/nights';

import type { HotSpotVenue } from './domain/mapLayers';

type Select = (venueId: string, point: LatLng | null, open: () => void) => void;

// The Xceed page of a night: its venue's page on that night, or the night's own page when no venue matched.
export function useOpenXceed() {
  const router = useRouter();
  return useCallback(
    (event: ExternalEvent) => {
      const target = xceedTarget(event);
      if (target.kind === 'venue')
        router.push({
          pathname: '/venue/[id]',
          params: { id: target.venueId, xceed: event.eventId },
        });
      else router.push({ pathname: '/xceed/[id]', params: { id: event.eventId } });
    },
    [router],
  );
}

// The venues of the upcoming Xceed nights on the map (Luca, Dec 20). A night tapped in the event strip arrives here as ?xceed=<id>:
// like a card of the carousel, the map first shows where it is, then opens its page.
export function useMapXceed(citySlug: string, hotSpots: readonly HotSpotVenue[], select: Select) {
  const router = useRouter();
  const events = useExternalEvents(citySlug);
  const open = useOpenXceed();
  const spots = useMemo(
    () => placeXceedSpots(events.data ?? [], new Set(hotSpots.map((spot) => spot.venueId))),
    [events.data, hotSpots],
  );
  const markedHotSpots = useMemo(
    () => withXceedBadges(hotSpots, events.data ?? []),
    [hotSpots, events.data],
  );
  const { xceed } = useLocalSearchParams<{ xceed?: string }>();
  useEffect(() => {
    if (!xceed || !events.data) return;
    // Consumed once: coming back to the map must not open the page again.
    router.setParams({ xceed: undefined });
    const event = events.data.find((candidate) => candidate.eventId === xceed);
    if (!event) return;
    const target = xceedTarget(event);
    const key = target.kind === 'venue' ? target.venueId : `xceed:${event.eventId}`;
    select(key, target.point, () => open(event));
  }, [xceed, events.data, router, select, open]);
  return { spots, hotSpots: markedHotSpots, open };
}
