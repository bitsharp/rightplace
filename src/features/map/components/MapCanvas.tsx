import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';

import { YouMarker } from '@/components/app/YouMarker';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { SpotPressSurface } from '@/features/spots/components/SpotPressSurface';

import type { ExternalEvent } from '@/features/explore/domain/types';
import type { XceedSpotPlacement } from '@/features/xceed/domain/nights';

import type { EventSpotPlacement } from '../domain/eventSpots';
import type { MapLayers } from '../domain/mapLayers';
import type { OwnSpot as OwnSpotData } from '../domain/ownSpot';
import { cityRegion, type CityCenter, type MapRegion } from '../domain/region';
import type { FoundVenue, HighlightTarget } from '../useVenueFocus';
import { mapAppearance } from '../mapStyle';

import { FriendOnlyMarkers } from './FriendMarkers';
import { FoundVenueMarker } from './FoundVenueMarker';
import { HighlightMarker } from './HighlightMarker';
import { MapVignette } from './MapVignette';
import { OwnMarker, type OwnIdentity } from './OwnMarker';
import { EventMarkers, HotSpotMarkers, MapMarker, SpotMarkers, Z_INDEX } from './MapMarkers';
import { XceedMarkers } from './XceedMarkers';

const NO_URLS: Record<string, string> = {};

export type MapCity = CityCenter & { slug: string; name: string };

type Props = {
  city: MapCity;
  layers: MapLayers;
  // The exact point while the app is open (on the phone only) or the ~500 m cell; null when the toggle is off.
  you: LatLng | null;
  // Overrides the city centre, e.g. to keep the framing when switching to full screen.
  initialRegion?: MapRegion;
  onRegionChange?: (region: MapRegion) => void;
  onOpenVenue: (venueId: string) => void;
  // Creators' nights tonight ("stasera" layer), already placed so they never overlap a hot spot.
  events?: readonly EventSpotPlacement[];
  onOpenEvent?: (eventId: string) => void;
  // Venues of the upcoming Xceed nights (third party, not declarations), placed beside the venues' hot spots.
  xceedEvents?: readonly XceedSpotPlacement[];
  onOpenXceed?: (event: ExternalEvent) => void;
  // My own declaration tonight, drawn whatever the turnout ("stasera" layer); null when I have none.
  ownSpot?: OwnSpotData | null;
  // Whose face the own marker draws; without it the declaration has no marker.
  me?: OwnIdentity | null;
  // A 3 s press on the map picked this point: the caller opens the "serata in questo punto" sheet.
  onPickSpot?: (point: LatLng) => void;
  // Signed photos of the friends going (one batch per screen); a missing one draws the initial.
  avatarUrls?: Record<string, string>;
  focus?: MapFocus;
  // The venue just picked from "I più animati": a ring on its coordinates.
  highlight?: HighlightTarget | null;
  // The venue of "Vedi sulla mappa": its name and a ring, until another one is chosen.
  found?: FoundVenue | null;
  // Height covered by the carousel: the map keeps its attribution (Apple "Maps / Legal") above it.
  bottomInset?: number;
};

// A request to centre on a point (the coarse "Tu" cell). The object itself is the request: a new object
// asks again for the same point, a re-render with the same object does not fight the user's panning.
export type MapFocus = {
  point: LatLng;
  // Closer framing than the default (a tapped card zooms in); animated=false: no camera animation.
  delta?: number;
  animated?: boolean;
};

const FOCUS_DELTA = 0.02;
const FOCUS_MS = 400;

const NO_EVENTS: readonly EventSpotPlacement[] = [];
const NO_XCEED: readonly XceedSpotPlacement[] = [];

export function MapCanvas({
  city,
  layers,
  you,
  initialRegion,
  onRegionChange,
  onOpenVenue,
  events = NO_EVENTS,
  onOpenEvent,
  xceedEvents = NO_XCEED,
  onOpenXceed,
  ownSpot = null,
  me = null,
  onPickSpot,
  avatarUrls,
  focus,
  highlight = null,
  found = null,
  bottomInset = 0,
}: Props) {
  const { t } = useTranslation('map');
  const mapRef = useRef<MapView>(null);
  useEffect(() => {
    if (!focus) return;
    mapRef.current?.animateToRegion(
      {
        latitude: focus.point.lat,
        longitude: focus.point.lng,
        latitudeDelta: focus.delta ?? FOCUS_DELTA,
        longitudeDelta: focus.delta ?? FOCUS_DELTA,
      },
      focus.animated === false ? 0 : FOCUS_MS,
    );
  }, [focus]);
  const map = (
    <MapView
      ref={mapRef}
      style={styles.map}
      accessibilityLabel={t('mapA11y', { city: city.name })}
      initialRegion={initialRegion ?? cityRegion(city)}
      onRegionChangeComplete={onRegionChange}
      mapPadding={{ top: 0, left: 0, right: 0, bottom: bottomInset }}
      showsUserLocation={false}
      showsPointsOfInterests={false}
      showsTraffic={false}
      toolbarEnabled={false}
      {...mapAppearance}
    >
      <FriendOnlyMarkers venues={layers.friendOnly} urls={avatarUrls} onOpenVenue={onOpenVenue} />
      <SpotMarkers spots={layers.spots} urls={avatarUrls} onOpenVenue={onOpenVenue} />
      <XceedMarkers events={xceedEvents} onOpen={onOpenXceed} />
      <EventMarkers events={events} onOpenEvent={onOpenEvent} />
      <HotSpotMarkers hotSpots={layers.hotSpots} urls={avatarUrls} onOpenVenue={onOpenVenue} />
      {highlight ? <HighlightMarker target={highlight} /> : null}
      {found ? <FoundVenueMarker venue={found} onOpenVenue={onOpenVenue} /> : null}
      {ownSpot && me ? (
        <OwnMarker spot={ownSpot} me={me} urls={avatarUrls ?? NO_URLS} onOpenVenue={onOpenVenue} />
      ) : null}
      {you ? (
        <MapMarker
          testID="marker-you"
          contentKey={`${you.lat}:${you.lng}`}
          coordinate={you}
          zIndex={Z_INDEX.you}
        >
          <YouMarker />
        </MapMarker>
      ) : null}
    </MapView>
  );
  return (
    <View style={styles.canvas}>
      {onPickSpot ? (
        <SpotPressSurface mapRef={mapRef} onPick={onPickSpot}>
          {map}
        </SpotPressSurface>
      ) : (
        map
      )}
      <MapVignette />
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: StyleSheet.absoluteFill,
  map: StyleSheet.absoluteFill,
});
