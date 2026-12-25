import { assertEquals } from 'jsr:@std/assert@1';
import { handleVenuePhotos, type VenuePhotosDeps } from './handler.ts';

const image = 'https://lh3.googleusercontent.com/p/abc';

function makeDeps(overrides: Partial<VenuePhotosDeps> = {}) {
  const fetched: string[] = [];
  const imported: unknown[] = [];
  const deps: VenuePhotosDeps = {
    key: 'k',
    fetchItems: (datasetId) => {
      fetched.push(datasetId);
      return Promise.resolve([{ placeId: 'a', imageUrl: image }, { placeId: 'b' }]);
    },
    importRows: (rows) => {
      imported.push(...rows);
      return Promise.resolve(rows.length);
    },
    log: () => {},
    ...overrides,
  };
  return { deps, fetched, imported };
}

const post = (body: unknown, key = 'k') =>
  new Request('https://f', {
    method: 'POST',
    headers: { 'x-events-key': key },
    body: JSON.stringify(body),
  });
const webhook = { resource: { defaultDatasetId: 'abc123' } };

Deno.test('senza la chiave giusta rifiuta, anche con la chiave non configurata', async () => {
  const { deps, fetched } = makeDeps();
  assertEquals((await handleVenuePhotos(post(webhook, 'no'), deps)).status, 401);
  assertEquals((await handleVenuePhotos(post(webhook, ''), { ...deps, key: '' })).status, 401);
  assertEquals(fetched, []);
});

Deno.test('salva le foto della run che ha chiamato', async () => {
  const { deps, fetched, imported } = makeDeps();
  const response = await handleVenuePhotos(post(webhook), deps);
  assertEquals(await response.json(), { received: 1, imported: 1 });
  assertEquals(fetched, ['abc123']);
  assertEquals(imported, [{ google_place_id: 'a', image_url: image }]);
});

Deno.test('senza un dataset valido non chiama Apify', async () => {
  const { deps, fetched } = makeDeps();
  assertEquals((await handleVenuePhotos(post({}), deps)).status, 400);
  const strange = { resource: { defaultDatasetId: '../x' } };
  assertEquals((await handleVenuePhotos(post(strange), deps)).status, 400);
  assertEquals(fetched, []);
});

Deno.test('se Apify non risponde dice 502 e non tocca le foto', async () => {
  const { deps, imported } = makeDeps({ fetchItems: () => Promise.reject(new Error('down')) });
  assertEquals((await handleVenuePhotos(post(webhook), deps)).status, 502);
  assertEquals(imported, []);
});
