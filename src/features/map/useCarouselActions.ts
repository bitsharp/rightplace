import type { CarouselItem } from './domain/carousel';
import type { MapVenue } from './domain/mapLayers';
import { useVenueFocus } from './useVenueFocus';

// What the carousel does with a card, whatever its category: a tap shows the venue on the map and then opens
// its detail; a card that stops at the centre only shows the venue.
export function useCarouselActions(
  rows: readonly MapVenue[],
  onOpenVenue: (venueId: string) => void,
) {
  const { focus, highlight, select, preview } = useVenueFocus(rows, onOpenVenue);
  return {
    focus,
    highlight,
    openCard: (item: CarouselItem) => select(item.venueId, item.point),
    previewCard: (item: CarouselItem) => preview(item.venueId, item.point),
  };
}
