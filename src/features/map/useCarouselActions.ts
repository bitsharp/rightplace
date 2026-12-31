import type { CarouselItem } from './domain/carousel';
import type { MapVenue } from './domain/mapLayers';
import { useVenueFocus } from './useVenueFocus';

// What the carousel does with a card, whatever its category: a tap shows the venue on the map and then opens
// its detail. Scrolling the carousel never touches the map.
export function useCarouselActions(
  rows: readonly MapVenue[],
  onOpenVenue: (venueId: string) => void,
) {
  const { focus, highlight, found, select, show } = useVenueFocus(rows, onOpenVenue);
  return {
    focus,
    highlight,
    found,
    select,
    show,
    openCard: (item: CarouselItem) => select(item.venueId, item.point),
  };
}
