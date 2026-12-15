import type { MapVenue } from './mapLayers';
import { cityRegion } from './region';
import { friendPoints, framingWithFriends } from './friendsFraming';

const MILANO = cityRegion({ lat: 45.4642, lng: 9.19, defaultZoom: 13 });

const venue = (
  venueId: string,
  lat: number,
  lng: number,
  friendsCount: number | null,
): MapVenue => ({
  venueId,
  name: venueId,
  kind: 'club',
  lat,
  lng,
  typicalLevel: 0,
  goingBand: null,
  maybeBand: null,
  isHotSpot: false,
  isSponsored: false,
  friendsGoing: null,
  friendIds: null,
  friendsCount,
  isSpot: false,
});

describe('friendPoints', () => {
  it('prende solo i locali con almeno un amico, da tutti gli strati', () => {
    const points = friendPoints({
      hotSpots: [],
      spots: [venue('s', 45.5, 9.2, 1), venue('s0', 45.5, 9.2, 0)],
      friendOnly: [venue('f', 45.4, 9.1, 2)],
    });
    expect(points).toEqual([
      { lat: 45.5, lng: 9.2 },
      { lat: 45.4, lng: 9.1 },
    ]);
  });
});

describe('framingWithFriends', () => {
  it('senza amici o con gli amici già dentro la vista di partenza non cambia nulla', () => {
    expect(framingWithFriends(MILANO, [])).toBeNull();
    expect(framingWithFriends(MILANO, [{ lat: 45.465, lng: 9.191 }])).toBeNull();
  });

  it('con un amico fuori vista allarga (zoom out) finché tutti si vedono, mai più stretto della partenza', () => {
    const far = { lat: 45.6, lng: 9.4 };
    const framing = framingWithFriends(MILANO, [far]);
    expect(framing).not.toBeNull();
    const half = (framing?.delta ?? 0) / 2;
    const { point } = framing ?? { point: { lat: 0, lng: 0 } };
    expect(Math.abs(far.lat - point.lat)).toBeLessThan(half);
    expect(Math.abs(far.lng - point.lng)).toBeLessThan(half);
    expect(Math.abs(MILANO.latitude - point.lat)).toBeLessThan(half);
    expect(framing?.delta ?? 0).toBeGreaterThan(MILANO.longitudeDelta);
  });
});
