import { assertEquals } from 'jsr:@std/assert@1';
import { handleExternalEvents, type ExternalEventsDeps } from './handler.ts';

const item = {
  type: 'event',
  url: 'https://xceed.me/en/milano/event/x/1',
  name: 'X',
  startsAt: '2026-12-19T23:00:00+01:00',
  venue: { name: 'V', latitude: 45.4, longitude: 9.1 },
};

function makeDeps(overrides: Partial<ExternalEventsDeps> = {}) {
  const fetched: (string | null)[] = [];
  const imported: unknown[][] = [];
  const logs: string[] = [];
  const deps: ExternalEventsDeps = {
    key: 'k',
    fetchItems: (datasetId) => {
      fetched.push(datasetId);
      return Promise.resolve([item]);
    },
    importRows: (rows) => {
      imported.push(rows);
      return Promise.resolve(rows.length);
    },
    log: (m) => logs.push(m),
    ...overrides,
  };
  return { deps, fetched, imported, logs };
}

const post = (body: unknown, key = 'k') =>
  new Request('https://f', {
    method: 'POST',
    headers: { 'x-events-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

Deno.test('senza la chiave giusta rifiuta', async () => {
  const { deps, fetched } = makeDeps();
  assertEquals((await handleExternalEvents(post({}, 'no'), deps)).status, 401);
  assertEquals((await handleExternalEvents(post({}, ''), makeDeps({ key: '' }).deps)).status, 401);
  assertEquals(fetched, []);
});

Deno.test('dal webhook di Apify legge il dataset della run e importa', async () => {
  const { deps, fetched, imported } = makeDeps();
  const response = await handleExternalEvents(
    post({ resource: { defaultDatasetId: 'abc123XYZ' } }),
    deps,
  );
  assertEquals(response.status, 200);
  assertEquals(await response.json(), { received: 1, imported: 1 });
  assertEquals(fetched, ['abc123XYZ']);
  assertEquals(imported[0].length, 1);
});

Deno.test("senza dataset usa l'ultima run riuscita", async () => {
  const { deps, fetched } = makeDeps();
  await handleExternalEvents(post({}), deps);
  assertEquals(fetched, [null]);
});

Deno.test("un id di dataset strano non arriva mai nell'URL", async () => {
  const { deps, fetched } = makeDeps();
  assertEquals(
    (await handleExternalEvents(post({ resource: { defaultDatasetId: '../x?y' } }), deps)).status,
    400,
  );
  assertEquals(fetched, []);
});

Deno.test('se Apify non risponde dice 502 e non importa nulla', async () => {
  const { deps, imported } = makeDeps({ fetchItems: () => Promise.reject(new Error('down')) });
  assertEquals((await handleExternalEvents(post({}), deps)).status, 502);
  assertEquals(imported, []);
});

Deno.test('dopo l’importazione cerca i locali mancanti e lo dice', async () => {
  const { deps } = makeDeps({
    locate: () => Promise.resolve({ looked_up: 3, found: 2, linked: 5 }),
  });
  const response = await handleExternalEvents(post({}), deps);
  assertEquals(await response.json(), {
    received: 1,
    imported: 1,
    venues: { looked_up: 3, found: 2, linked: 5 },
  });
});

Deno.test('se la ricerca dei locali fallisce le serate restano importate', async () => {
  const { deps } = makeDeps({ locate: () => Promise.reject(new Error('x')) });
  const response = await handleExternalEvents(post({}), deps);
  assertEquals(response.status, 200);
  assertEquals((await response.json()).imported, 1);
});

Deno.test('ogni importazione rinnova anche le foto dei locali, pure se Xceed non risponde', async () => {
  let asked = 0;
  const refreshPhotos = () => Promise.resolve(++asked);
  await handleExternalEvents(post({}), makeDeps({ refreshPhotos }).deps);
  const down = makeDeps({ refreshPhotos, fetchItems: () => Promise.reject(new Error('down')) });
  assertEquals((await handleExternalEvents(post({}), down.deps)).status, 502);
  assertEquals(asked, 2);
  await handleExternalEvents(post({}, 'no'), makeDeps({ refreshPhotos }).deps);
  assertEquals(asked, 2);
});

Deno.test('se le foto non partono le serate restano importate', async () => {
  const { deps, logs } = makeDeps({ refreshPhotos: () => Promise.reject(new Error('APIFY_402')) });
  assertEquals((await handleExternalEvents(post({}), deps)).status, 200);
  assertEquals(logs.some((line) => line.includes('APIFY_402')), true);
});
