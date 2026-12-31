import type { XceedSpotPlacement } from '@/features/xceed/domain/nights';

import type { CarouselItem } from './carousel';
import type { EventSpotPlacement } from './eventSpots';
import type { MapVenue, ScreenMapLayers } from './mapLayers';

// Everything the filter acts on: the markers of the map and the cards below it.
export type MapContent = {
  layers: ScreenMapLayers;
  eventSpots: EventSpotPlacement[];
  xceedSpots: XceedSpotPlacement[];
  carousel: CarouselItem[];
};

const isKept = (venue: MapVenue) => venue.isSpot || (venue.friendsCount ?? 0) > 0;

// Only the venues where friends go and the nights created on the map with a long press, which Luca calls "hotspot"
// (Dec 31): a venue that is merely crowded (isHotSpot, estimates included) goes away. My own night always stays: its marker is
// drawn apart and its card is the way to change it.
export function filterFriendsAndSpots({ layers, carousel }: MapContent): MapContent {
  const hotSpots = layers.hotSpots.filter(isKept);
  const shown = new Set(
    [...hotSpots, ...layers.friendOnly, ...layers.spots].map((venue) => venue.venueId),
  );
  return {
    layers: { ...layers, hotSpots },
    eventSpots: [],
    xceedSpots: [],
    carousel: carousel.filter((item) => item.category === 'own' || shown.has(item.venueId)),
  };
}

export const hasNoVenues = ({ hotSpots, friendOnly, spots }: ScreenMapLayers): boolean =>
  hotSpots.length + friendOnly.length + spots.length === 0;
