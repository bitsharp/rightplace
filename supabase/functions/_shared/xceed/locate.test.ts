import { assertEquals } from 'jsr:@std/assert@1';
import { buildPlaceLookup, locateVenues, placeOf, type VenueToLocate } from './locate.ts';

const pineta: VenueToLocate = {
  city_slug: 'milano',
  city_name: 'Milano',
  country: 'IT',
  lat: 45.46,
  lng: 9.19,
  radius_m: 12000,
  venue_name: 'Pineta Milano',
};

const place = {
  id: 'ChIJpineta',
  displayName: { text: 'Pineta Club' },
  location: { latitude: 45.47, longitude: 9.2 },
  formattedAddress: 'Via X 1, Milano',
  primaryType: 'night_club',
  types: ['night_club', 'establishment'],
};

Deno.test('cerca il nome del locale nella città, un solo risultato', () => {
  const { url, init } = buildPlaceLookup(pineta, 'key');
  assertEquals(url, 'https://places.googleapis.com/v1/places:searchText');
  const body = JSON.parse(String(init.body));
  assertEquals(body.textQuery, 'Pineta Milano');
  assertEquals(body.pageSize, 1);
  assertEquals(body.languageCode, 'it');
  assertEquals(body.locationBias.circle.center, { latitude: 45.46, longitude: 9.19 });
  assertEquals((init.headers as Record<string, string>)['X-Goog-Api-Key'], 'key');
});

Deno.test('aggiunge la città al nome se manca', () => {
  const body = JSON.parse(String(buildPlaceLookup({ ...pineta, venue_name: 'Gate' }, 'k').init.body));
  assertEquals(body.textQuery, 'Gate Milano');
});

Deno.test('legge il luogo trovato come riga del catalogo', () => {
  assertEquals(placeOf({ places: [place] }), {
    google_place_id: 'ChIJpineta',
    name: 'Pineta Club',
    kind: 'club',
    lat: 45.47,
    lng: 9.2,
    address: 'Via X 1, Milano',
    types: ['night_club', 'establishment'],
  });
  assertEquals(placeOf({ places: [] }), null);
  assertEquals(placeOf({}), null);
});

Deno.test('trova, salva e collega i locali; ricorda anche quelli non trovati', async () => {
  const linked: [string, string, string | null][] = [];
  const result = await locateVenues({
    toLocate: () => Promise.resolve([pineta, { ...pineta, venue_name: 'Nowhere' }]),
    lookup: (venue) => Promise.resolve(venue.venue_name === 'Nowhere' ? { places: [] } : { places: [place] }),
    save: () => Promise.resolve('venue-1'),
    link: (city, name, venueId) => {
      linked.push([city, name, venueId]);
      return Promise.resolve(venueId ? 2 : 0);
    },
  });
  assertEquals(result, { looked_up: 2, found: 1, linked: 2 });
  assertEquals(linked, [
    ['milano', 'Pineta Milano', 'venue-1'],
    ['milano', 'Nowhere', null],
  ]);
});

Deno.test('un luogo fuori città (salvataggio rifiutato) conta come non trovato', async () => {
  const linked: (string | null)[] = [];
  const result = await locateVenues({
    toLocate: () => Promise.resolve([pineta]),
    lookup: () => Promise.resolve({ places: [place] }),
    save: () => Promise.reject(new Error('OUT_OF_CITY')),
    link: (_c, _n, venueId) => {
      linked.push(venueId);
      return Promise.resolve(0);
    },
  });
  assertEquals(result.found, 0);
  assertEquals(linked, [null]);
});

Deno.test('se Google non risponde non ricorda nulla: si riprova alla prossima importazione', async () => {
  const linked: unknown[] = [];
  const result = await locateVenues({
    toLocate: () => Promise.resolve([pineta]),
    lookup: () => Promise.reject(new Error('PLACES_HTTP_500')),
    save: () => Promise.resolve('x'),
    link: (...args) => {
      linked.push(args);
      return Promise.resolve(0);
    },
  });
  assertEquals(result, { looked_up: 1, found: 0, linked: 0 });
  assertEquals(linked, []);
});
