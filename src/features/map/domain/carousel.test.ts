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

describe('buildCarouselItems', () => {
  it('senza nulla da mostrare la lista è vuota', () => {
    expect(buildCarouselItems(none)).toEqual([]);
  });

  it('la card della mia serata e quella degli amici portano gli orari della riga della mappa', () => {
    const hours = { startsAt: '21:00', endsAt: null };
    const rows = [row('own', { hours }), row('fr', { hours })];
    const items = buildCarouselItems({ ...none, own, rows, friendVenues: [friendVenue('fr')] });
    expect(items.map((item) => item.hours)).toEqual([hours, hours]);
  });

  it('la mia serata è sempre la prima, anche se il suo locale è poco affollato', () => {
    const items = buildCarouselItems({
      ...none,
      own,
      busiest: [busy('b1', '100+')],
      friendVenues: [friendVenue('fr')],
    });
    expect(items.map((item) => item.venueId)).toEqual(['own', 'b1', 'fr']);
  });

  describe('dopo la mia serata: per affollamento della fascia oraria corrente', () => {
    const ids = (items: { venueId: string }[]) => items.map((item) => item.venueId);

    it('ordina per fascia "stasera" più alta, non per categoria', () => {
      const items = buildCarouselItems({
        ...none,
        busiest: [busy('low', '3–10'), busy('top', '50–100'), busy('mid', '20–30')],
      });
      expect(ids(items)).toEqual(['top', 'mid', 'low']);
    });

    it('conta la più alta tra "ci vado" e "forse"', () => {
      const maybeHeavy: BusiestVenue = { ...busy('m', 'pochi'), maybeBand: '50–100' };
      const items = buildCarouselItems({
        ...none,
        busiest: [busy('g', '20–30'), maybeHeavy],
      });
      expect(ids(items)).toEqual(['m', 'g']);
    });

    it('a parità di fascia vince la posizione nella classifica "di solito" (ordine del server)', () => {
      const items = buildCarouselItems({
        ...none,
        busiest: [busy('first', '20–30'), busy('second', '20–30'), busy('third', '20–30')],
        friendVenues: [friendVenue('nuovo')],
        rows: [row('nuovo', { isHotSpot: true, goingBand: '20–30', maybeBand: 'pochi' })],
      });
      expect(ids(items)).toEqual(['first', 'second', 'third', 'nuovo']);
    });

    it('a parità di fascia e fuori classifica ordina per nome', () => {
      const hot = { isHotSpot: true, goingBand: '10–20', maybeBand: 'pochi' } as const;
      const items = buildCarouselItems({
        ...none,
        rows: [row('z', hot), row('a', hot)],
        friendVenues: [friendVenue('z'), friendVenue('a')],
      });
      expect(ids(items)).toEqual(['a', 'z']);
    });

    it('la sponsorizzata resta etichettata ma non va in cima d’ufficio: segue l’affollamento', () => {
      const quiet = row('spon', {
        isSponsored: true,
        isHotSpot: true,
        goingBand: '3–10',
        maybeBand: 'pochi',
      });
      const items = buildCarouselItems({
        ...none,
        rows: [quiet],
        sponsored: quiet,
        busiest: [busy('b1', '30–50')],
        recommended,
      });
      expect(items.map((item) => [item.venueId, item.category])).toEqual([
        ['b1', 'busiest'],
        ['spon', 'sponsored'],
        ['rec', 'recommended'],
      ]);
      const crowded = { ...quiet, goingBand: '100+' as const };
      const first = buildCarouselItems({
        ...none,
        rows: [crowded],
        sponsored: crowded,
        busiest: [busy('b1')],
      });
      expect(first[0]).toMatchObject({ venueId: 'spon', category: 'sponsored' });
    });

    it('un locale non è un punto caldo: la sua fascia sotto soglia non conta e va in fondo', () => {
      const bare = row('bare', { goingBand: '50–100', maybeBand: '50–100', isHotSpot: false });
      const items = buildCarouselItems({
        ...none,
        rows: [bare],
        friendVenues: [friendVenue('bare')],
        busiest: [busy('b1', 'pochi')],
      });
      expect(ids(items)).toEqual(['b1', 'bare']);
    });

    it('un locale di una categoria precedente usa comunque la fascia dei più animati', () => {
      const items = buildCarouselItems({
        ...none,
        friendVenues: [friendVenue('x'), friendVenue('fr')],
        rows: [row('x', { isHotSpot: true, goingBand: '10–20', maybeBand: 'pochi' })],
        busiest: [busy('fr', '50–100')],
      });
      expect(items.map((item) => [item.venueId, item.category])).toEqual([
        ['fr', 'friends'],
        ['x', 'friends'],
      ]);
    });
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
