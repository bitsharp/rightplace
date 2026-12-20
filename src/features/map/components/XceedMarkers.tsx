import { XceedSpot } from '@/components/app/XceedSpot';
import type { ExternalEvent } from '@/features/explore/domain/types';
import type { XceedSpotPlacement } from '@/features/xceed/domain/nights';

import { MapMarker, Z_INDEX } from './MapMarkers';
import { MarkerTapArea, markerPress } from './MarkerTapArea';

type Props = {
  events: readonly XceedSpotPlacement[];
  onOpen?: (event: ExternalEvent) => void;
};

// The venues of the upcoming Xceed nights (Luca, Dec 20): below the hot spots, which stay the main thing on the map.
export function XceedMarkers({ events, onOpen }: Props) {
  return events.map(({ event, lat, lng }) => {
    const testID = `marker-xceed-${event.eventId}`;
    const open = () => onOpen?.(event);
    return (
      <MapMarker
        key={event.eventId}
        contentKey={[event.eventId, event.title].join(':')}
        testID={testID}
        coordinate={{ lat, lng }}
        zIndex={Z_INDEX.xceed}
        onPress={markerPress(open)}
      >
        <MarkerTapArea testID={testID} onPress={open}>
          <XceedSpot title={event.title} venueName={event.venueName ?? ''} />
        </MarkerTapArea>
      </MapMarker>
    );
  });
}
