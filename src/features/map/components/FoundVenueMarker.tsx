import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { HighlightRing } from '@/components/app/HighlightRing';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import type { FoundVenue } from '../useVenueFocus';

import { MapMarker, Z_INDEX } from './MapMarkers';
import { MarkerTapArea, markerPress } from './MarkerTapArea';

const TEST_ID = 'marker-found';
const TAG_HEIGHT = 28;
const MAX_TAG_WIDTH = 180;

type Props = { venue: FoundVenue; onOpenVenue: (venueId: string) => void };

// The venue chosen with "Vedi sulla mappa": its name and a still ring, whether or not it has a marker of its own
// (most venues have none until someone declares them). It says where the place is, never how many people go.
export function FoundVenueMarker({ venue, onOpenVenue }: Props) {
  const { t } = useTranslation('map');
  const open = () => onOpenVenue(venue.venueId);
  return (
    <MapMarker
      testID={TEST_ID}
      contentKey={`${venue.venueId}:${venue.name}`}
      coordinate={venue.point}
      zIndex={Z_INDEX.found}
      onPress={markerPress(open)}
    >
      <MarkerTapArea testID={TEST_ID} onPress={open}>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={t('found.a11y', { name: venue.name })}
          style={styles.stack}
        >
          <View style={styles.tag}>
            <Text variant="body13Medium" numberOfLines={1}>
              {venue.name}
            </Text>
          </View>
          <HighlightRing animated={false} />
          {/* Balances the tag above, so the ring stays centred on the venue. */}
          <View style={styles.spacer} />
        </View>
      </MarkerTapArea>
    </MapMarker>
  );
}

const styles = StyleSheet.create({
  stack: { alignItems: 'center' },
  tag: {
    height: TAG_HEIGHT,
    maxWidth: MAX_TAG_WIDTH,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  spacer: { height: TAG_HEIGHT },
});
