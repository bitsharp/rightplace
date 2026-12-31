import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/app/TopBar';
import { Text } from '@/components/ui/Text';
import { TourOverlay } from '@/features/tour/components/TourOverlay';
import { SpotSheet } from '@/features/spots/components/SpotSheet';
import { colors, spacing } from '@/theme/tokens';

import { MapHeader } from '../components/MapHeader';
import { MapStage } from '../components/MapStage';
import { VenueCarousel } from '../components/VenueCarousel';
import { useMapScreen } from '../useMapScreen';

type Screen = ReturnType<typeof useMapScreen>;

// The carousel over the map, with the load error above it when the map could not be fetched.
function MapBottom({ map, urls }: { map: Screen; urls: Record<string, string> }) {
  const { t } = useTranslation('map');
  return (
    <>
      {map.loadFailed ? (
        <Text variant="body13" color="textSecondary" style={styles.error}>
          {t('loadError')}
        </Text>
      ) : null}
      <VenueCarousel items={map.carousel} you={map.you} urls={urls} onOpen={map.openCard} />
    </>
  );
}

export function MapScreen() {
  const map = useMapScreen();
  const { avatarUrls, ...topBar } = map.topBar;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* Stories live in the Feed only (Miro, Dec 2026). */}
      <TopBar {...topBar} stories={undefined} />
      <MapStage
        city={map.city}
        layers={map.layers}
        events={map.eventSpots}
        xceedEvents={map.xceedSpots}
        onOpenXceed={map.openXceed}
        ownSpot={map.ownSpot}
        me={map.me}
        you={map.you}
        onOpenVenue={map.openVenue}
        onOpenEvent={map.openEvent}
        onPickSpot={map.pickSpot}
        avatarUrls={avatarUrls}
        header={<MapHeader cityName={map.city?.name ?? null} />}
        bottom={<MapBottom map={map} urls={avatarUrls} />}
        onOpenSearch={map.openSearch}
        onEnableLocation={map.openLocationSettings}
        venueFocus={map.venueFocus}
        highlight={map.highlight}
        found={map.found}
      />
      <SpotSheet point={map.spotPoint} onClose={map.closeSpot} />
      <TourOverlay screen="map" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  error: { marginHorizontal: spacing.lg },
});
