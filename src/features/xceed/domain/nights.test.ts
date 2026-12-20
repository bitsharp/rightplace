import type { ExternalEvent } from '@/features/explore/domain/types';

import {
  placeXceedSpots,
  venueXceedNight,
  withXceedBadges,
  xceedTarget,
  xceedTimes,
} from './nights';

const TZ = 'Europe/Rome';
// Sat 19 Dec 2026, 20:00 in Milano.
const NOW = new Date('2026-12-19T19:00:00Z');

const event = (eventId: string, over: Partial<ExternalEvent> = {}): ExternalEvent => ({
  eventId,
  title: `Serata ${eventId}`,
  venueName: 'Arena',
  venueId: 'v1',
  startsAt: '2026-12-19T22:00:00Z',
  endsAt: '2026-12-20T04:00:00Z',
  imageUrl: null,
  url: `https://xceed.me/${eventId}`,
  genres: [],
  lineup: [],
  about: null,
  lat: 45.46,
  lng: 9.19,
  ...over,
});

describe('placeXceedSpots', () => {
  it('un pallino per ogni locale con serate in arrivo, anche nei prossimi giorni', () => {
    const spots = placeXceedSpots(
      [
        event('tonight'),
        event('tomorrow', { startsAt: '2026-12-20T22:00:00Z', venueId: 'v2', lat: 45.5, lng: 9.2 }),
        event('nowhere', { venueId: null, lat: null, lng: null }),
      ],
      new Set(),
    );
    expect(spots.map((spot) => spot.event.eventId)).toEqual(['tonight', 'tomorrow']);
    expect(spots[0]).toMatchObject({ lat: 45.46, lng: 9.19 });
  });

  it('un locale con più serate ha un solo pallino, quello della prima serata', () => {
    const spots = placeXceedSpots(
      [event('first'), event('later', { startsAt: '2026-12-21T22:00:00Z' })],
      new Set(),
    );
    expect(spots.map((spot) => spot.event.eventId)).toEqual(['first']);
  });

  it('ignora una serata senza coordinate numeriche (copia salvata da una versione vecchia)', () => {
    const old = { ...event('old'), lat: undefined, lng: undefined } as unknown as ExternalEvent;
    expect(placeXceedSpots([old], new Set())).toEqual([]);
    expect(xceedTarget(old).point).toBeNull();
  });

  it('un locale che ha già un punto caldo non ha un pallino a parte: lo stesso viola sparirebbe sotto', () => {
    const spots = placeXceedSpots(
      [event('hot'), event('quiet', { venueId: 'v2', lat: 45.5, lng: 9.2 })],
      new Set(['v1']),
    );
    expect(spots.map((spot) => spot.event.eventId)).toEqual(['quiet']);
  });
});

describe('withXceedBadges', () => {
  const hotSpot = (venueId: string) => ({ venueId, name: venueId }) as never;

  it('segna i punti caldi dei locali con una serata Xceed in arrivo', () => {
    const marked = withXceedBadges([hotSpot('v1'), hotSpot('v9')], [event('a')]);
    expect(marked.map((spot: { hasXceed?: boolean }) => spot.hasXceed)).toEqual([true, false]);
  });
});

describe('venueXceedNight', () => {
  it('sceglie la serata indicata, anche se non è stasera', () => {
    const other = event('b', { startsAt: '2026-12-22T22:00:00Z' });
    expect(venueXceedNight([event('a'), other], 'v1', 'b', NOW, TZ)).toBe(other);
  });

  it('senza indicazione mostra la serata di stasera del locale', () => {
    const tonight = event('a');
    expect(
      venueXceedNight(
        [event('x', { venueId: 'v2' }), event('t', { startsAt: '2026-12-20T22:00:00Z' }), tonight],
        'v1',
        undefined,
        NOW,
        TZ,
      ),
    ).toBe(tonight);
  });

  it('ignora una serata indicata che è di un altro locale', () => {
    expect(venueXceedNight([event('a', { venueId: 'v2' })], 'v1', 'a', NOW, TZ)).toBeNull();
  });
});

describe('xceedTarget', () => {
  it('con un locale apre il locale', () => {
    expect(xceedTarget(event('a'))).toEqual({
      kind: 'venue',
      venueId: 'v1',
      point: { lat: 45.46, lng: 9.19 },
    });
  });

  it('senza locale apre la serata', () => {
    expect(xceedTarget(event('a', { venueId: null, lat: null, lng: null }))).toEqual({
      kind: 'event',
      eventId: 'a',
      point: null,
    });
  });
});

describe('xceedTimes', () => {
  it("orario d'inizio e fine con l'ora della città", () => {
    expect(xceedTimes(event('a'), 'it', TZ)).toBe('23:00 – 05:00');
  });

  it('senza fine solo l’inizio', () => {
    expect(xceedTimes(event('a', { endsAt: null }), 'it', TZ)).toBe('23:00');
  });
});
