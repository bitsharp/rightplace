import type { BusiestVenue, MyDeclaration, RecommendedVenue } from '../api';

import { buildCarouselItems } from './carousel';
import type { FriendVenue, MapVenue } from './mapLayers';

const row = (venueId: string, overrides: Partial<MapVenue> = {}): MapVenue => ({
  venueId,
  name: venueId.toUpperCase(),
  kind: 'club',
  lat: 45.46,
  lng: 9.19,
  typicalLevel: 0,
  goingBand: null,
  maybeBand: null,
  isHotSpot: false,
  isSponsored: false,
  friendsGoing: null,
  friendIds: null,
  friendsCount: null,
  isSpot: false,
  ...overrides,
});

const own: MyDeclaration = {
  venueId: 'own',
  venueName: 'Mio',
  eventId: null,
  intent: 'going',
  expiresAt: '2026-12-08T05:00:00Z',
};
const friendVenue = (venueId: string): FriendVenue => ({
  venueId,
  name: venueId.toUpperCase(),
  handles: ['volpe.viola'],
  friendIds: ['u1'],
  count: 1,
});
const busy = (venueId: string, goingBand: BusiestVenue['goingBand'] = '20–30'): BusiestVenue => ({
  venueId,
  name: venueId.toUpperCase(),
  kind: 'bar',
  typicalLevel: 3,
  photoUrl: 'https://img.test/b.jpg',
  goingBand,
  maybeBand: 'pochi',
});
const recommended: RecommendedVenue = {
  venueId: 'rec',
  name: 'Consigliato',
  kind: 'rooftop',
  reason: 'hot',
};

const none = {
  own: null,
  ownPoint: null,
  rows: [] as MapVenue[],
  sponsored: null,
  friendVenues: [] as FriendVenue[],
  busiest: [] as BusiestVenue[],
  recommended: null,
};

const categories = (items: { category: string }[]) => items.map((item) => item.category);

describe('buildCarouselItems', () => {
  it('senza nulla da mostrare la lista è vuota', () => {
    expect(buildCarouselItems(none)).toEqual([]);
  });

  it('ordina: la mia serata, sponsorizzata, amici, più animati, consigliata', () => {
    const items = buildCarouselItems({
      own,
      ownPoint: { lat: 45.1, lng: 9.1 },
      rows: [row('spon', { isSponsored: true })],
      sponsored: row('spon', { isSponsored: true }),
      friendVenues: [friendVenue('fr')],
      busiest: [busy('b1')],
      recommended,
    });
    expect(categories(items)).toEqual(['own', 'sponsored', 'friends', 'busiest', 'recommended']);
  });

  it('non ripete lo stesso locale: vince la prima categoria', () => {
    const items = buildCarouselItems({
      ...none,
      own: { ...own, venueId: 'a' },
      ownPoint: { lat: 1, lng: 2 },
      sponsored: row('a'),
      friendVenues: [friendVenue('a'), friendVenue('b')],
      busiest: [busy('b'), busy('c')],
      recommended: { ...recommended, venueId: 'c' },
    });
    expect(items.map((item) => [item.venueId, item.category])).toEqual([
      ['a', 'own'],
      ['b', 'friends'],
      ['c', 'busiest'],
    ]);
  });

  it('mantiene l’ordine dei più animati del server (get_busiest_tonight)', () => {
    const items = buildCarouselItems({ ...none, busiest: [busy('z'), busy('a'), busy('m')] });
    expect(items.map((item) => item.venueId)).toEqual(['z', 'a', 'm']);
  });

  it('la mia serata porta l’intenzione e le coordinate della mappa, o quelle del dettaglio', () => {
    const fromRows = buildCarouselItems({ ...none, own, rows: [row('own', { lat: 1, lng: 2 })] });
    expect(fromRows[0]).toMatchObject({ intent: 'going', point: { lat: 1, lng: 2 }, kind: 'club' });
    const fromDetail = buildCarouselItems({ ...none, own, ownPoint: { lat: 3, lng: 4 } });
    expect(fromDetail[0]?.point).toEqual({ lat: 3, lng: 4 });
    expect(buildCarouselItems({ ...none, own })[0]?.point).toBeNull();
  });

  it('gli amici portano i volti e prendono genere e coordinate dalla riga del locale', () => {
    const [item] = buildCarouselItems({
      ...none,
      rows: [row('fr', { kind: 'rooftop', lat: 5, lng: 6 })],
      friendVenues: [friendVenue('fr')],
    });
    expect(item).toMatchObject({
      category: 'friends',
      kind: 'rooftop',
      point: { lat: 5, lng: 6 },
      handles: ['volpe.viola'],
      friendIds: ['u1'],
      band: null,
    });
  });

  it('la fascia c’è solo per i punti caldi (principio 2): sponsorizzata sotto soglia non ne ha', () => {
    const hot = row('s', { isHotSpot: true, goingBand: '10–20', maybeBand: 'pochi' });
    expect(buildCarouselItems({ ...none, sponsored: hot })[0]?.band).toBe('10–20');
    const bare = row('s', { goingBand: null });
    expect(buildCarouselItems({ ...none, sponsored: bare })[0]?.band).toBeNull();
  });

  it('i più animati portano fascia, foto e coordinate dalle righe della mappa', () => {
    const [item] = buildCarouselItems({
      ...none,
      rows: [row('b1', { lat: 7, lng: 8 })],
      busiest: [busy('b1')],
    });
    expect(item).toMatchObject({
      band: '20–30',
      photoUrl: 'https://img.test/b.jpg',
      point: { lat: 7, lng: 8 },
      kind: 'bar',
    });
  });

  it('il consigliato porta il motivo e, senza riga sulla mappa, nessuna coordinata', () => {
    const [item] = buildCarouselItems({ ...none, recommended });
    expect(item).toMatchObject({ reason: 'hot', point: null, band: null });
  });
});
