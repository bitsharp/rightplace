import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { DEFAULT_MAX_FACES } from '@/components/app/FriendFaces';
import { isTonight } from '@/features/creator/domain/eventRow';
import { useCityEvents } from '@/features/events/hooks';
import { useSession } from '@/features/auth/useSession';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { useCoarsePositionStore } from '@/features/profile/location';
import { usePrecisePosition, usePrecisePositionStore } from '@/features/profile/precisePosition';
import { useTopBar } from '@/features/posts/useTopBar';
import { useVenueDetail } from '@/features/venue/hooks';
import { useActiveCities } from '@/features/venues/hooks';

import type { BusiestVenue, MyDeclaration } from './api';
import { placeEventSpots, type EventSpotPlacement } from './domain/eventSpots';
import { buildMapLayers, mergeMapRows, shownFaceIds, type MapVenue } from './domain/mapLayers';
import { buildOwnSpot, coordsOfVenue, type OwnSpot } from './domain/ownSpot';
import { buildCarouselItems } from './domain/carousel';
import { useBusiestTonight, useCityMap, useMyDeclaration, useRecommendedVenue } from './hooks';
import { useCarouselActions } from './useCarouselActions';
import { useCurrentCity } from './useCurrentCity';
import { useFriendsSpotsFilter } from './useFriendsSpotsFilter';
import { useFoundVenue } from './useFoundVenue';
import { useMapLiveRefresh } from './useMapLiveRefresh';
import { useMapXceed } from './useMapXceed';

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

// One map: the general rows (bands, hot spots, estimates) plus the friends going, merged by venue.
function useMapLayers(citySlug: string) {
  const general = useCityMap(citySlug, 'general');
  const friends = useCityMap(citySlug, 'friends');
  const generalRows = general.data ?? NO_ROWS;
  const friendRows = friends.data ?? NO_ROWS;
  const rows = useMemo(() => mergeMapRows(generalRows, friendRows), [generalRows, friendRows]);
  const layers = useMemo(() => buildMapLayers(rows), [rows]);
  return { layers, rows, generalRows, loadFailed: general.isError || friends.isError };
}

export function useMapScreen() {
  const router = useRouter();
  const { profile, userId } = useSession();
  const citySlug = useCurrentCity();
  useMapLiveRefresh(userId);
  const cities = useActiveCities();
  const { layers, rows, generalRows, loadFailed } = useMapLayers(citySlug);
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
  const coarseCell = useCoarsePositionStore((state) => state.cell);
  const precise = usePrecisePositionStore((state) => state.position);
  usePrecisePosition(profile?.locationOptIn === true);
  const openVenue = useOpenVenue();
  const cards = useCarouselActions(rows, openVenue);
  useFoundVenue(cards.show);
  const xceed = useMapXceed(citySlug, layers.hotSpots, cards.select);
  const carousel = useMemo(
    () =>
      buildCarouselItems({
        own: declaration.data ?? null,
        ownPoint: ownSpot ? { lat: ownSpot.lat, lng: ownSpot.lng } : null,
        rows,
        sponsored,
        friendVenues: layers.friendVenues,
        busiest: busiest.data ?? NO_BUSIEST,
        recommended: recommended.data ?? null,
      }),
    [
      declaration.data,
      ownSpot,
      rows,
      sponsored,
      layers.friendVenues,
      busiest.data,
      recommended.data,
    ],
  );
  // The hot spots of venues with an Xceed night carry a badge (their own Xceed dot would hide under them).
  const shownLayers = useMemo(
    () => ({ ...layers, hotSpots: xceed.hotSpots }),
    [layers, xceed.hotSpots],
  );
  const { shown, filter } = useFriendsSpotsFilter({
    layers: shownLayers,
    eventSpots,
    xceedSpots: xceed.spots,
    carousel,
  });
  // The point chosen with a 3 s press: while set, the "serata in questo punto" sheet is open.
  const [spotPoint, setSpotPoint] = useState<LatLng | null>(null);

  return {
    city: cities.data?.find((city) => city.slug === citySlug) ?? null,
    ...shown,
    friendsSpots: filter,
    openXceed: xceed.open,
    ownSpot,
    // My own face on the marker of the night I declared: the handle initial, and my photo from the batch.
    me: userId && profile ? { userId, handle: profile.handle } : null,
    loadFailed,
    // Only a user who turned the toggle on: the exact point while the app is open (on the phone only), else the
    // ~500 m cell the server knows.
    you: profile?.locationOptIn ? (precise ?? coarseCell) : null,
    openCard: cards.openCard,
    venueFocus: cards.focus,
    highlight: cards.highlight,
    found: cards.found,
    topBar,
    avatarUrls: topBar.avatarUrls,
    openVenue,
    spotPoint,
    pickSpot: setSpotPoint,
    closeSpot: () => setSpotPoint(null),
    openEvent: (eventId: string) =>
      router.push({ pathname: '/event/[id]', params: { id: eventId } }),
    openSearch: () => router.push('/search'),
    openLocationSettings: () => router.push('/profile/privacy'),
  };
}
