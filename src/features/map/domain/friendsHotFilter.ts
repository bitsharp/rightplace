import type { XceedSpotPlacement } from '@/features/xceed/domain/nights';

import type { CarouselItem } from './carousel';
import type { EventSpotPlacement } from './eventSpots';
import type { ScreenMapLayers } from './mapLayers';

// Everything the filter acts on: the markers of the map and the cards below it.
export type MapContent = {
  layers: ScreenMapLayers;
  eventSpots: EventSpotPlacement[];
  xceedSpots: XceedSpotPlacement[];
  carousel: CarouselItem[];
};

// Only the hot spots and the venues where friends go (Luca, Dec 31). My own night always stays: its marker is
// drawn apart and its card is the way to change it.
export function filterFriendsAndHot({ layers, carousel }: MapContent): MapContent {
  const spots = layers.spots.filter((spot) => (spot.friendsCount ?? 0) > 0);
  const shown = new Set(
    [...layers.hotSpots, ...layers.friendOnly, ...spots].map((venue) => venue.venueId),
  );
  return {
    layers: { ...layers, spots },
    eventSpots: [],
    xceedSpots: [],
    carousel: carousel.filter((item) => item.category === 'own' || shown.has(item.venueId)),
  };
}

export const hasNoVenues = ({ hotSpots, friendOnly, spots }: ScreenMapLayers): boolean =>
  hotSpots.length + friendOnly.length + spots.length === 0;
