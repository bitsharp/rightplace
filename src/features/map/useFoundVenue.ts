import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useVenueDetail } from '@/features/venue/hooks';

import type { FoundVenue } from './useVenueFocus';

// "Vedi sulla mappa" of a venue page arrives here as ?venue=<id>. Name and coordinates come from the venue detail
// (catalog data, already cached by the page we come from).
export function useFoundVenue(show: (venue: FoundVenue) => void) {
  const router = useRouter();
  const { venue: venueId } = useLocalSearchParams<{ venue?: string }>();
  const { data: detail } = useVenueDetail(venueId ?? '', Boolean(venueId));
  useEffect(() => {
    if (!venueId || !detail) return;
    // Consumed once: the same venue can be asked again later.
    router.setParams({ venue: undefined });
    show({ venueId, name: detail.name, point: { lat: detail.lat, lng: detail.lng } });
  }, [venueId, detail, router, show]);
}
