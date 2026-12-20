import type { ExternalEvent } from '@/features/explore/domain/types';

import { placeXceedSpots, venueXceedNight, xceedTarget, xceedTimes } from './nights';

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
  it('disegna solo le serate di stasera che hanno un punto', () => {
    const spots = placeXceedSpots(
      [
        event('tonight'),
        event('tomorrow', { startsAt: '2026-12-20T22:00:00Z' }),
        event('nowhere', { lat: null, lng: null }),
      ],
      NOW,
      TZ,
      new Set(),
    );
    expect(spots.map((spot) => spot.event.eventId)).toEqual(['tonight']);
    expect(spots[0]).toMatchObject({ lat: 45.46, lng: 9.19 });
  });

  it('ignora una serata senza coordinate numeriche (copia salvata da una versione vecchia)', () => {
    const old = { ...event('old'), lat: undefined, lng: undefined } as unknown as ExternalEvent;
    expect(placeXceedSpots([old], NOW, TZ, new Set())).toEqual([]);
    expect(xceedTarget(old).point).toBeNull();
  });

  it('dopo mezzanotte la serata è ancora quella di stasera', () => {
    const late = new Date('2026-12-20T02:00:00Z');
    expect(placeXceedSpots([event('a')], late, TZ, new Set())).toHaveLength(1);
  });

  it('si sposta accanto al punto caldo del locale e alle altre serate dello stesso locale', () => {
    const [first, second] = placeXceedSpots([event('a'), event('b')], NOW, TZ, new Set(['v1']));
    expect(first?.lat).not.toBe(45.46);
    expect([second?.lat, second?.lng]).not.toEqual([first?.lat, first?.lng]);
    expect(Math.abs((first?.lat ?? 0) - 45.46)).toBeLessThan(0.002);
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
