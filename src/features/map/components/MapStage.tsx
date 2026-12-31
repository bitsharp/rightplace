import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { useTabBarInset } from '@/components/app/tabBarInset';
import { colors, spacing } from '@/theme/tokens';

import type { ExternalEvent } from '@/features/explore/domain/types';
import type { XceedSpotPlacement } from '@/features/xceed/domain/nights';

import type { EventSpotPlacement } from '../domain/eventSpots';
import type { MapLayers } from '../domain/mapLayers';
import type { OwnSpot } from '../domain/ownSpot';
import { framingWithFriends, friendPoints } from '../domain/friendsFraming';
import { cityRegion, type MapRegion } from '../domain/region';
import type { FoundVenue, HighlightTarget } from '../useVenueFocus';

import { MapCanvas, type MapCity, type MapFocus } from './MapCanvas';
import { FriendsSpotsToggle } from './FriendsSpotsToggle';
import { MapLegend } from './MapLegend';
import type { OwnIdentity } from './OwnMarker';
import { MapControls } from './MapControls';
import { CAROUSEL_INSET } from './VenueCarouselCard';

type Props = {
  city: MapCity | null;
  layers: MapLayers;
  you: { lat: number; lng: number } | null;
  onOpenVenue: (venueId: string) => void;
  events?: readonly EventSpotPlacement[];
  onOpenEvent?: (eventId: string) => void;
  xceedEvents?: readonly XceedSpotPlacement[];
  onOpenXceed?: (event: ExternalEvent) => void;
  ownSpot?: OwnSpot | null;
  me?: OwnIdentity | null;
  onPickSpot?: (point: { lat: number; lng: number }) => void;
  avatarUrls?: Record<string, string>;
  onOpenSearch: () => void;
  // Title drawn over the top of the map.
  header?: ReactNode;
  // The venue carousel (and its notices) over the bottom of the map.
  bottom?: ReactNode;
  // Opens the existing location toggle (privacy settings) from the "location is off" notice.
  onEnableLocation?: () => void;
  // A card of the carousel: move the camera there and ring the venue (when tapped, before its detail opens).
  venueFocus?: MapFocus;
  highlight?: HighlightTarget | null;
  // The venue of "Vedi sulla mappa": the camera stays on it.
  found?: FoundVenue | null;
  // The "only friends and spots" button on the left, under the title.
  friendsSpots?: { on: boolean; toggle: () => void };
};

// Principle 3: the map never asks for a permission by itself. With the toggle on it recentres on the coarse cell;
// with it off it only points to the toggle.
function useLocate(
  you: { lat: number; lng: number } | null,
  setFocus: (focus: MapFocus) => void,
  onEnableLocation?: () => void,
) {
  const { t } = useTranslation('map');
  return () => {
    if (you) return setFocus({ point: you });
    Alert.alert(t('locateOff.title'), t('locateOff.body'), [
      { text: t('locateOff.cancel'), style: 'cancel' },
      { text: t('locateOff.enable'), onPress: onEnableLocation },
    ]);
  };
}

// Once per city, as soon as the friends' venues are known: zoom out so all of them are on screen (Luca, Dec 2026).
// Adjusted while rendering (no effect); later updates of the layers never move the camera again.
// Not while the map is showing a venue the user looked up: friends loading late must not take it away.
function useFriendsFraming(
  city: MapCity | null,
  layers: MapLayers,
  found: FoundVenue | null,
  setFocus: (focus: MapFocus) => void,
) {
  const [framedCity, setFramedCity] = useState<string | null>(null);
  if (!city || framedCity === city.slug) return;
  const points = friendPoints(layers);
  if (points.length === 0) return;
  setFramedCity(city.slug);
  if (found) return;
  const framing = framingWithFriends(cityRegion(city), points);
  if (framing) setFocus(framing);
}

// The map fills the screen: title on top with the friends/spots filter under it, round buttons on the right, the carousel and the optional legend below.
export function MapStage({
  city,
  layers,
  you,
  onOpenVenue,
  header,
  bottom,
  onOpenSearch,
  onEnableLocation,
  venueFocus,
  highlight,
  found = null,
  friendsSpots,
  ...eventProps
}: Props) {
  const [legendShown, setLegendShown] = useState(false);
  const [focus, setFocus] = useState<MapFocus | undefined>(undefined);
  // Local framing only (never persisted): it survives a re-render of the map.
  // Tied to its city: when the city changes the map goes back to the new city centre.
  const [framing, setFraming] = useState<{ slug: string; region: MapRegion } | null>(null);
  const region = framing && framing.slug === city?.slug ? framing.region : undefined;
  const setRegion = (next: MapRegion) => city && setFraming({ slug: city.slug, region: next });
  // A new request from a card replaces the current one (adjusted while rendering, no effect).
  const [seenFocus, setSeenFocus] = useState<MapFocus | undefined>(undefined);
  if (venueFocus !== seenFocus) {
    setSeenFocus(venueFocus);
    if (venueFocus) setFocus(venueFocus);
  }
  useFriendsFraming(city, layers, found, setFocus);
  const locate = useLocate(you, setFocus, onEnableLocation);
  // The map stays full screen behind the floating tab bar; carousel and attribution sit above it.
  const tabInset = useTabBarInset();
  return (
    <View testID="map-box" style={styles.box}>
      {city ? (
        <>
          <MapCanvas
            key={city.slug}
            city={city}
            layers={layers}
            you={you}
            initialRegion={region}
            onRegionChange={setRegion}
            onOpenVenue={onOpenVenue}
            focus={focus}
            highlight={highlight}
            found={found}
            bottomInset={CAROUSEL_INSET + tabInset}
            {...eventProps}
          />
          <View pointerEvents="box-none" style={styles.top}>
            {header}
            {friendsSpots ? (
              <FriendsSpotsToggle on={friendsSpots.on} onToggle={friendsSpots.toggle} />
            ) : null}
          </View>
          <MapControls
            onOpenFilters={onOpenSearch}
            onToggleLegend={() => setLegendShown((shown) => !shown)}
            legendShown={legendShown}
            onLocate={locate}
          />
          <View
            testID="map-bottom"
            pointerEvents="box-none"
            style={[styles.bottom, { bottom: tabInset }]}
          >
            {legendShown ? (
              <View pointerEvents="none" style={styles.legend}>
                <MapLegend />
              </View>
            ) : null}
            {bottom}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    backgroundColor: colors.mapCanvas,
    overflow: 'hidden',
  },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  bottom: { position: 'absolute', left: 0, right: 0, gap: spacing.sm },
  legend: { marginHorizontal: spacing.lg },
});
