import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { DEFAULT_MAX_FACES } from '@/components/app/FriendFaces';
import { isTonight } from '@/features/creator/domain/eventRow';
import { useCityEvents } from '@/features/events/hooks';
import { useSession } from '@/features/auth/useSession';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { useCoarsePositionStore } from '@/features/profile/location';
import { useTopBar } from '@/features/posts/useTopBar';
import { useVenueDetail } from '@/features/venue/hooks';
import { useActiveCities } from '@/features/venues/hooks';

import type { BusiestVenue, MyDeclaration } from './api';
import { placeEventSpots, type EventSpotPlacement } from './domain/eventSpots';
import {
  buildMapLayers,
  featuredHotSpot,
  mergeMapRows,
  shownFaceIds,
  type HotSpotVenue,
  type MapVenue,
} from './domain/mapLayers';
import { buildOwnSpot, coordsOfVenue, type OwnSpot } from './domain/ownSpot';
import type { FeaturedCard } from './components/MapCards';
import { useBusiestTonight, useCityMap, useMyDeclaration, useRecommendedVenue } from './hooks';
import { useBusiestFocus } from './useBusiestFocus';
import { useCurrentCity } from './useCurrentCity';
import { useMapLiveRefresh } from './useMapLiveRefresh';

const NO_ROWS: readonly MapVenue[] = [];
const NO_BUSIEST: readonly BusiestVenue[] = [];
// Marker and child both report a tap on some devices: one navigation per venue is enough.
const DOUBLE_TAP_MS = 600;

function useOpenVenue() {
  const router = useRouter();
  const last = useRef({ venueId: '', at: 0 });
  return useCallback(
    (venueId: string) => {
      const now = Date.now();
      if (last.current.venueId === venueId && now - last.current.at < DOUBLE_TAP_MS) return;
      last.current = { venueId, at: now };
      router.push({ pathname: '/venue/[id]', params: { id: venueId } });
    },
    [router],
  );
}

// A face in the list under the map opens that friend's profile (principle 6: only accepted follows are listed).
function useOpenFriend() {
  const router = useRouter();
  const last = useRef({ handle: '', at: 0 });
  return useCallback(
    (handle: string) => {
      const now = Date.now();
      if (last.current.handle === handle && now - last.current.at < DOUBLE_TAP_MS) return;
      last.current = { handle, at: now };
      router.push({ pathname: '/u/[handle]', params: { handle } });
    },
    [router],
  );
}

const NO_SPOTS: EventSpotPlacement[] = [];

// Creators' nights of the current night ("stasera" layer, principle 11).
function useEventSpots(citySlug: string, hotSpots: readonly MapVenue[]) {
  const events = useCityEvents(citySlug, '', 1);
  return useMemo(() => {
    if (!events.data) return NO_SPOTS;
    const now = new Date();
    const tonight = events.data.filter((event) => isTonight(event.startsAt, now, event.timezone));
    return placeEventSpots(tonight, new Set(hotSpots.map((spot) => spot.venueId)));
  }, [events.data, hotSpots]);
}

// The declared venue is drawn even when get_city_map has no row for it: then its coordinates come
// from the venue detail (catalog data, cached for an hour), never from other people's data.
function useOwnSpot(
  declaration: MyDeclaration | null | undefined,
  generalRows: readonly MapVenue[],
): OwnSpot | null {
  const mine = declaration ?? null;
  const fromMap = mine ? coordsOfVenue(generalRows, mine.venueId) : null;
  const detail = useVenueDetail(mine?.venueId ?? '', mine !== null && fromMap === null);
  const fromDetail = detail.data ? { lat: detail.data.lat, lng: detail.data.lng } : null;
  return buildOwnSpot(mine, fromMap ?? fromDetail);
}

// The card under the map: the busiest hot spot that no other card already shows, with its cover photo
// (catalog data from the venue detail, cached for an hour; never other people's data).
function useFeatured(
  hotSpots: readonly HotSpotVenue[],
  covered: readonly (string | undefined)[],
): FeaturedCard | null {
  const venue = featuredHotSpot(
    hotSpots,
    covered.filter((id): id is string => id !== undefined),
  );
  const detail = useVenueDetail(venue?.venueId ?? '', venue !== null);
  return venue ? { venue, photoUrl: detail.data?.photoUrl ?? null } : null;
}

// One map: the general rows (bands, hot spots, estimates) plus the friends going, merged by venue.
function useMapLayers(citySlug: string) {
  const general = useCityMap(citySlug, 'general');
  const friends = useCityMap(citySlug, 'friends');
  const generalRows = general.data ?? NO_ROWS;
  const friendRows = friends.data ?? NO_ROWS;
  const layers = useMemo(
    () => buildMapLayers(mergeMapRows(generalRows, friendRows)),
    [generalRows, friendRows],
  );
  return { layers, generalRows, loadFailed: general.isError || friends.isError };
}

export function useMapScreen() {
  const router = useRouter();
  const { profile, userId } = useSession();
  const citySlug = useCurrentCity();
  useMapLiveRefresh(userId);
  const cities = useActiveCities();
  const { layers, generalRows, loadFailed } = useMapLayers(citySlug);
  // One batch for the whole screen (top bar and map): only the faces the markers and the list draw.
  const friendIds = useMemo(
    () => shownFaceIds(layers.friendVenues, DEFAULT_MAX_FACES),
    [layers.friendVenues],
  );
  const topBar = useTopBar(friendIds);
  const eventSpots = useEventSpots(citySlug, layers.hotSpots);
  const declaration = useMyDeclaration();
  const recommended = useRecommendedVenue(citySlug);
  const busiest = useBusiestTonight(citySlug);
  const ownSpot = useOwnSpot(declaration.data, generalRows);
  const sponsored = generalRows.find((row) => row.isSponsored) ?? null;
  const featured = useFeatured(layers.hotSpots, [declaration.data?.venueId, sponsored?.venueId]);
  const coarseCell = useCoarsePositionStore((state) => state.cell);
  const openVenue = useOpenVenue();
  const busiestFocus = useBusiestFocus(generalRows, openVenue);
  const openFriend = useOpenFriend();
  // The point chosen with a 3 s press: while set, the "serata in questo punto" sheet is open.
  const [spotPoint, setSpotPoint] = useState<LatLng | null>(null);

  return {
    city: cities.data?.find((city) => city.slug === citySlug) ?? null,
    layers,
    eventSpots,
    ownSpot,
    // My own face on the marker of the night I declared: the handle initial, and my photo from the batch.
    me: userId && profile ? { userId, handle: profile.handle } : null,
    loadFailed,
    // Only a user who turned the toggle on ever has a cell; it is already ~500 m coarse.
    you: profile?.locationOptIn ? coarseCell : null,
    featured,
    sponsored,
    recommended: recommended.data ?? null,
    busiest: busiest.data ?? NO_BUSIEST,
    selectBusiest: busiestFocus.select,
    busiestFocus: busiestFocus.focus,
    highlight: busiestFocus.highlight,
    declaration: declaration.data ?? null,
    topBar,
    avatarUrls: topBar.avatarUrls,
    openVenue,
    openFriend,
    spotPoint,
    pickSpot: setSpotPoint,
    closeSpot: () => setSpotPoint(null),
    openEvent: (eventId: string) =>
      router.push({ pathname: '/event/[id]', params: { id: eventId } }),
    openSearch: () => router.push('/search'),
    openLocationSettings: () => router.push('/profile/privacy'),
  };
}
