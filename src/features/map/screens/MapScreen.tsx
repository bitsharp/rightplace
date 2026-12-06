import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/app/TopBar';
import { TourOverlay } from '@/features/tour/components/TourOverlay';
import { SpotSheet } from '@/features/spots/components/SpotSheet';
import { colors } from '@/theme/tokens';

import { MapBottomPanel } from '../components/MapBottomPanel';
import { MapHeader } from '../components/MapHeader';
import { MapStage } from '../components/MapStage';
import { useMapScreen } from '../useMapScreen';

export function MapScreen() {
  const map = useMapScreen();
  const { avatarUrls, ...topBar } = map.topBar;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <TopBar {...topBar} />
      <MapStage
        city={map.city}
        layers={map.layers}
        events={map.eventSpots}
        ownSpot={map.ownSpot}
        me={map.me}
        you={map.you}
        onOpenVenue={map.openVenue}
        onOpenEvent={map.openEvent}
        onPickSpot={map.pickSpot}
        avatarUrls={avatarUrls}
        header={<MapHeader cityName={map.city?.name ?? null} />}
        onOpenSearch={map.openSearch}
        onEnableLocation={map.openLocationSettings}
        busiestFocus={map.busiestFocus}
        highlight={map.highlight}
      />
      <MapBottomPanel
        loadFailed={map.loadFailed}
        friendVenues={map.layers.friendVenues}
        avatarUrls={avatarUrls}
        featured={map.featured}
        you={map.you}
        sponsored={map.sponsored}
        recommended={map.recommended}
        busiest={map.busiest}
        declaration={map.declaration}
        onOpenVenue={map.openVenue}
        onOpenFriend={map.openFriend}
        onSelectBusiest={map.selectBusiest}
      />
      <SpotSheet point={map.spotPoint} onClose={map.closeSpot} />
      <TourOverlay screen="map" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
