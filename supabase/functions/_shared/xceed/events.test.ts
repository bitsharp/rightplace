import { assertEquals } from 'jsr:@std/assert@1';
import { parseXceedEvents } from './events.ts';

const event = {
  type: 'event',
  url: 'https://xceed.me/en/milano/event/friday-night-714/249132',
  name: 'Friday Night',
  startsAt: '2026-12-19T23:00:00+01:00',
  endsAt: '2026-12-20T05:00:00+01:00',
  venue: { name: 'The Beach', city: 'Milano', citySlug: 'milano', latitude: 45.45, longitude: 9.2 },
  coverUrl: 'https://images.xceed.me/cover.jpg',
  lineup: [{ name: 'DJ' }],
};

Deno.test("legge solo i dati pubblici dell'evento", () => {
  assertEquals(parseXceedEvents([event]), [
    {
      url: event.url,
      title: 'Friday Night',
      venue_name: 'The Beach',
      starts_at: '2026-12-19T23:00:00+01:00',
      ends_at: '2026-12-20T05:00:00+01:00',
      image_url: 'https://images.xceed.me/cover.jpg',
      lat: 45.45,
      lng: 9.2,
      city_slug: 'milano',
      genres: [],
      lineup: ['DJ'],
      about: null,
    },
  ]);
});

Deno.test('scarta locali, artisti ed eventi senza nome, data o link', () => {
  assertEquals(
    parseXceedEvents([
      { ...event, type: 'venue' },
      { ...event, type: 'artist' },
      { ...event, name: '' },
      { ...event, startsAt: undefined },
      { ...event, url: 42 },
      'rubbish',
      null,
    ]),
    [],
  );
});

Deno.test("trova l'immagine anche in altri campi e tollera la sua assenza", () => {
  const { coverUrl: _c, ...bare } = event;
  assertEquals(
    parseXceedEvents([{ ...bare, images: [{ url: 'https://i/a.jpg' }] }])[0].image_url,
    'https://i/a.jpg',
  );
  assertEquals(
    parseXceedEvents([{ ...bare, imageUrl: 'https://i/b.jpg' }])[0].image_url,
    'https://i/b.jpg',
  );
  assertEquals(parseXceedEvents([bare])[0].image_url, null);
  assertEquals(parseXceedEvents([{ ...bare, venue: undefined }])[0].venue_name, null);
});

Deno.test('senza tipo un elemento con nome e data è un evento', () => {
  const { type: _t, ...untyped } = event;
  assertEquals(parseXceedEvents([untyped]).length, 1);
});

Deno.test("senza coordinate (come nell'output reale) tiene la città dello slug", () => {
  const row = parseXceedEvents([
    {
      ...event,
      venue: { name: 'Pineta Milano', citySlug: 'milano', latitude: null, longitude: null },
    },
  ])[0];
  assertEquals([row.lat, row.lng, row.city_slug], [null, null, 'milano']);
});

Deno.test('uno slug città strano non passa', () => {
  const row = parseXceedEvents([{ ...event, venue: { name: 'X', citySlug: 'Mi lano; drop' } }])[0];
  assertEquals(row.city_slug, null);
});

Deno.test('tiene generi musicali, nomi della line-up e descrizione, ripuliti', () => {
  const row = parseXceedEvents([
    {
      ...event,
      genres: ['Techno', { name: 'House' }, 'Techno', '', 7],
      lineup: [{ name: 'Anna' }, 'Bob', { url: 'https://x' }],
      about: '  <p>Una notte <b>lunga</b></p>\n\n',
    },
  ])[0];
  assertEquals(row.genres, ['Techno', 'House']);
  assertEquals(row.lineup, ['Anna', 'Bob']);
  assertEquals(row.about, 'Una notte lunga');
});

Deno.test('limita generi, line-up e descrizione', () => {
  const row = parseXceedEvents([
    {
      ...event,
      genres: Array.from({ length: 20 }, (_, i) => `G${i}`),
      lineup: Array.from({ length: 30 }, (_, i) => ({ name: `A${i}` })),
      about: 'x'.repeat(2000),
    },
  ])[0];
  assertEquals(row.genres.length, 6);
  assertEquals(row.lineup.length, 12);
  assertEquals(row.about?.length, 600);
});
