import type { CarouselItem } from './carousel';
import { filterFriendsAndSpots, type MapContent } from './friendsSpotsFilter';
import { buildMapLayers, type MapVenue } from './mapLayers';

const venue = (venueId: string, overrides: Partial<MapVenue> = {}): MapVenue => ({
  venueId,
  name: `Locale ${venueId}`,
  kind: 'club',
  lat: 45.46,
  lng: 9.19,
  typicalLevel: 0,
  goingBand: 'pochi',
  maybeBand: 'pochi',
  isHotSpot: false,
  isSponsored: false,
  friendsGoing: null,
  friendIds: null,
  friendsCount: null,
  isSpot: false,
  ...overrides,
});
const withFriend = { friendsGoing: ['volpe.viola'], friendIds: ['u2'], friendsCount: 1 };

const card = (venueId: string, category: CarouselItem['category']): CarouselItem => ({
  category,
  venueId,
  name: venueId,
  kind: 'club',
  point: null,
  band: null,
  photoUrl: null,
});

const content = (overrides: Partial<MapContent> = {}): MapContent => ({
  layers: buildMapLayers([
    venue('hot', { isHotSpot: true, goingBand: '3–10' }),
    venue('hot-friends', { isHotSpot: true, goingBand: '3–10', ...withFriend }),
    venue('hot-spot', { isSpot: true, isHotSpot: true, goingBand: '3–10' }),
    venue('friends', withFriend),
    venue('spot', { isSpot: true, goingBand: null, maybeBand: null }),
    venue('friend-spot', { isSpot: true, goingBand: null, maybeBand: null, ...withFriend }),
  ]),
  eventSpots: [{ lat: 45.46, lng: 9.19 } as MapContent['eventSpots'][number]],
  xceedSpots: [{ lat: 45.46, lng: 9.19 } as MapContent['xceedSpots'][number]],
  carousel: [],
  ...overrides,
});

const ids = (rows: readonly { venueId: string }[]) => rows.map((row) => row.venueId);

describe('filterFriendsAndSpots', () => {
  it('tiene i locali dove vanno gli amici e le serate create sulla mappa, toglie i punti caldi senza amici', () => {
    const { layers } = filterFriendsAndSpots(content());
    expect(ids(layers.hotSpots)).toEqual(['hot-friends', 'hot-spot']);
    expect(ids(layers.friendOnly)).toEqual(['friends']);
    expect(ids(layers.spots)).toEqual(['spot', 'friend-spot']);
  });

  it('toglie le serate dei creator e i pallini Xceed', () => {
    const shown = filterFriendsAndSpots(content());
    expect(shown.eventSpots).toEqual([]);
    expect(shown.xceedSpots).toEqual([]);
  });

  it('nelle card restano la mia serata e i locali ancora sulla mappa', () => {
    const carousel = [
      card('mine', 'own'),
      card('hot', 'busiest'),
      card('hot-friends', 'friends'),
      card('ad', 'sponsored'),
      card('spot', 'recommended'),
    ];
    const shown = filterFriendsAndSpots(content({ carousel }));
    expect(ids(shown.carousel)).toEqual(['mine', 'hot-friends', 'spot']);
  });
});
