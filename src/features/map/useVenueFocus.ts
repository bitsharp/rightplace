import { useCallback, useEffect, useRef, useState } from 'react';

import type { LatLng } from '@/features/profile/domain/coarsen';
import { useReduceMotion } from '@/features/tour/useReduceMotion';

import type { MapFocus } from './components/MapCanvas';
import { coordsOfVenue } from './domain/ownSpot';
import type { MapVenue } from './domain/mapLayers';

// Time to see the camera land and the ring pulse before the detail opens.
export const OPEN_DELAY_MS = 900;
export const REDUCED_OPEN_DELAY_MS = 300;
// Closer than the "Vai alla mia posizione" framing (0.02).
export const VENUE_FOCUS_DELTA = 0.008;

export type HighlightTarget = { venueId: string; point: LatLng; animated: boolean };
export type FoundVenue = { venueId: string; name: string; point: LatLng };

// Any card of the carousel: a tap first shows the venue on the map (camera + ring), then opens its detail; the
// last tap wins. Coordinates come from the rows of get_city_map, else from the card; without them the detail
// opens at once. `open` replaces the venue detail (an Xceed night opens the venue page on that night).
export function useVenueFocus(rows: readonly MapVenue[], onOpenVenue: (venueId: string) => void) {
  const reduceMotion = useReduceMotion();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [focus, setFocus] = useState<MapFocus | undefined>(undefined);
  const [highlight, setHighlight] = useState<HighlightTarget | null>(null);
  const [found, setFound] = useState<FoundVenue | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const select = useCallback(
    (venueId: string, cardPoint: LatLng | null = null, open = () => onOpenVenue(venueId)) => {
      clearTimeout(timer.current);
      setFound(null);
      const point = coordsOfVenue(rows, venueId) ?? cardPoint;
      if (!point) {
        setHighlight(null);
        open();
        return;
      }
      const animated = !reduceMotion;
      setFocus({ point, delta: VENUE_FOCUS_DELTA, animated });
      setHighlight({ venueId, point, animated });
      timer.current = setTimeout(
        () => {
          // The ring goes off as the detail covers the map: on return the map is plain again.
          setHighlight(null);
          open();
        },
        animated ? OPEN_DELAY_MS : REDUCED_OPEN_DELAY_MS,
      );
    },
    [rows, onOpenVenue, reduceMotion],
  );

  // A venue looked up with the search: the map goes there and stays, the venue keeps its tag until a card is chosen.
  const show = useCallback(
    (venue: FoundVenue) => {
      clearTimeout(timer.current);
      setHighlight(null);
      setFound(venue);
      setFocus({ point: venue.point, delta: VENUE_FOCUS_DELTA, animated: !reduceMotion });
    },
    [reduceMotion],
  );

  return { focus, highlight, found, select, show };
}
