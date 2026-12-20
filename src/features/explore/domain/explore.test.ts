import { exploreEvents, newBadge, placeholderIndex, tileCover } from './explore';
import type { ExternalEvent, VenueTile } from './types';

const tile = (overrides: Partial<VenueTile> = {}): VenueTile => ({
  venueId: 'v1',
  name: 'Arena',
  kind: 'club',
  postCount: 0,
  newCount: 0,
  lastPostAt: null,
  coverPostId: null,
  coverPhotoUrl: null,
  ...overrides,
});

const external = (id: string): ExternalEvent => ({
  eventId: id,
  title: id,
  venueName: null,
  venueId: null,
  genres: [],
  lineup: [],
  about: null,
  lat: null,
  lng: null,
  startsAt: '2026-12-19T22:00:00Z',
  endsAt: null,
  imageUrl: null,
  url: `https://xceed.me/${id}`,
});

const creator = (id: string, isSponsored: boolean) => ({
  eventId: id,
  name: id,
  venueId: 'v1',
  venueName: 'Arena',
  startsAt: '2026-12-19T22:00:00Z',
  isSponsored,
});

describe('tileCover', () => {
  it('usa la foto del post più recente quando è firmata', () => {
    expect(
      tileCover(tile({ coverPostId: 'p1', coverPhotoUrl: 'https://g/x' }), { p1: 'https://s/p1' }),
    ).toBe('https://s/p1');
  });

  it('altrimenti la foto del locale, altrimenti niente', () => {
    expect(tileCover(tile({ coverPostId: 'p1', coverPhotoUrl: 'https://g/x' }), {})).toBe(
      'https://g/x',
    );
    expect(tileCover(tile(), {})).toBeUndefined();
  });
});

describe('newBadge', () => {
  it('nasconde lo zero e si ferma a 9+', () => {
    expect(newBadge(0)).toBeNull();
    expect(newBadge(3)).toBe('3');
    expect(newBadge(12)).toBe('9+');
  });
});

describe('exploreEvents', () => {
  it('mette prima le serate sponsorizzate dei creator, poi quelle di Xceed', () => {
    const events = exploreEvents([creator('c1', false), creator('c2', true)], [external('x1')]);
    expect(events.map((event) => `${event.kind}:${event.id}`)).toEqual([
      'sponsored:c2',
      'external:x1',
    ]);
  });
});

describe('placeholderIndex', () => {
  it('sceglie sempre la stessa foto per lo stesso locale, tra quelle disponibili', () => {
    expect(placeholderIndex('arena', 9)).toBe(placeholderIndex('arena', 9));
    const picks = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => placeholderIndex(id, 9));
    picks.forEach((pick) => expect(pick).toBeGreaterThanOrEqual(0));
    picks.forEach((pick) => expect(pick).toBeLessThan(9));
    expect(new Set(picks).size).toBeGreaterThan(1);
  });
});
