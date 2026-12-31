import { useMemo, useState } from 'react';

import { filterFriendsAndSpots, hasNoVenues, type MapContent } from './domain/friendsSpotsFilter';

// Never persisted: a filter left on days ago would make the map look empty at the next launch.
export function useFriendsSpotsFilter({ layers, eventSpots, xceedSpots, carousel }: MapContent) {
  const [on, setOn] = useState(false);
  const shown = useMemo(() => {
    const all = { layers, eventSpots, xceedSpots, carousel };
    return on ? filterFriendsAndSpots(all) : all;
  }, [on, layers, eventSpots, xceedSpots, carousel]);
  return {
    shown,
    filter: {
      on,
      empty: on && hasNoVenues(shown.layers),
      toggle: () => setOn((current) => !current),
    },
  };
}
