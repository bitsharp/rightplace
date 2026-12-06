import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

import type { MapVenue } from '../domain/mapLayers';

import { VenueMarker, Z_INDEX } from './MapMarkers';

const DOT_SIZE = 14;
const NO_URLS: Record<string, string> = {};

// A venue where friends go but that is no hot spot (no turnout to show, principle 2): a small circle with
// their faces underneath, never a number.
export function FriendOnlyMarkers({
  venues,
  urls = NO_URLS,
  onOpenVenue,
}: {
  venues: MapVenue[];
  urls?: Record<string, string>;
  onOpenVenue: (venueId: string) => void;
}) {
  return venues.map((venue) => (
    <VenueMarker
      key={venue.venueId}
      venue={venue}
      urls={urls}
      contentKey={[venue.venueId, venue.friendsCount ?? ''].join(':')}
      testID={`marker-friends-${venue.venueId}`}
      zIndex={Z_INDEX.friendDot}
      onOpenVenue={onOpenVenue}
    >
      <View testID="friend-dot" style={styles.dot} />
    </VenueMarker>
  ));
}

const styles = StyleSheet.create({
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    borderWidth: 2,
    borderColor: colors.going,
    backgroundColor: colors.goingFill,
  },
});
