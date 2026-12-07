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

// Any card of the carousel: a tap first shows the venue on the map (camera + ring), then opens its detail; the
// last tap wins. Coordinates come from the rows of get_city_map, else from the card; without them the detail
// opens at once.
export function useVenueFocus(rows: readonly MapVenue[], onOpenVenue: (venueId: string) => void) {
  const reduceMotion = useReduceMotion();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [focus, setFocus] = useState<MapFocus | undefined>(undefined);
  const [highlight, setHighlight] = useState<HighlightTarget | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const select = useCallback(
    (venueId: string, cardPoint: LatLng | null = null) => {
      clearTimeout(timer.current);
      const point = coordsOfVenue(rows, venueId) ?? cardPoint;
      if (!point) {
        setHighlight(null);
        onOpenVenue(venueId);
        return;
      }
      const animated = !reduceMotion;
      setFocus({ point, delta: VENUE_FOCUS_DELTA, animated });
      setHighlight({ venueId, point, animated });
      timer.current = setTimeout(
        () => {
          // The ring goes off as the detail covers the map: on return the map is plain again.
          setHighlight(null);
          onOpenVenue(venueId);
        },
        animated ? OPEN_DELAY_MS : REDUCED_OPEN_DELAY_MS,
      );
    },
    [rows, onOpenVenue, reduceMotion],
  );

  // The card stopped at the centre of the carousel: show its venue on the map, open nothing.
  const preview = useCallback(
    (venueId: string, cardPoint: LatLng | null = null) => {
      const point = coordsOfVenue(rows, venueId) ?? cardPoint;
      if (!point) return setHighlight(null);
      const animated = !reduceMotion;
      setFocus({ point, delta: VENUE_FOCUS_DELTA, animated });
      setHighlight({ venueId, point, animated });
    },
    [rows, reduceMotion],
  );

  return { focus, highlight, select, preview };
}
