import { useRouter } from 'expo-router';

import { useCityEvents } from '@/features/events/hooks';
import { useCurrentCity } from '@/features/map/useCurrentCity';
import { usePostPhotoUrls } from '@/features/posts/hooks';
import { openLink } from '@/lib/links/links';

import { exploreEvents, tileCover } from './domain/explore';
import type { ExploreEvent, VenueTile } from './domain/types';
import { useExternalEvents, useVenueGrid } from './hooks';

// The venue grid of the former Friends tab: the city's venues with their newest photo, the event strip above.
export function useExploreScreen() {
  const router = useRouter();
  const city = useCurrentCity();
  const grid = useVenueGrid(city);
  const creatorEvents = useCityEvents(city, '');
  const externalEvents = useExternalEvents(city);
  const tiles = grid.data ?? [];
  const photoUrls = usePostPhotoUrls(
    tiles.flatMap((tile) => (tile.coverPostId ? [tile.coverPostId] : [])),
  );
  return {
    tiles,
    isLoading: grid.isLoading,
    isError: grid.isError,
    refresh: () => Promise.all([grid.refetch(), externalEvents.refetch()]),
    coverOf: (tile: VenueTile) => tileCover(tile, photoUrls),
    events: exploreEvents(creatorEvents.data ?? [], externalEvents.data ?? []),
    openVenue: (tile: VenueTile) =>
      router.push({ pathname: '/place/[id]', params: { id: tile.venueId, name: tile.name } }),
    openEvent: (event: ExploreEvent) => {
      if (event.kind === 'sponsored')
        router.push({ pathname: '/event/[id]', params: { id: event.id } });
      else void openLink(event.event.url);
    },
    openPeople: () => router.push('/friends/people'),
  };
}
