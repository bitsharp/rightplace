import { assertEquals } from 'jsr:@std/assert@1';
import {
  CACHE_TTL_MS,
  type CachedEvent,
  handleVibeEvents,
  type VibeHandlerDeps,
} from './handler.ts';

const now = new Date('2026-12-18T20:00:00Z');
const VENUE = '11111111-1111-4111-8111-111111111111';

const request = (body: unknown = { venueId: VENUE }) =>
  new Request('https://x/venue-vibe-events', { method: 'POST', body: JSON.stringify(body) });

const event = {
  id: 'e1',
  title: 'Techno night al Magazzini Generali',
  text: 'Categoria: Clubbing',
  url: 'https://www.vibeevents.it/eventi/e1',
  metadata: { vibe: 'Techno', image: 'https://cdn.vibeevents.it/e1.jpg' },
};

function makeDeps(overrides: Partial<VibeHandlerDeps> = {}) {
  const calls: string[] = [];
  const written: unknown[] = [];
  const deps: VibeHandlerDeps = {
    getUserId: () => Promise.resolve('user-1'),
    getVenueName: () => Promise.resolve('Magazzini Generali'),
    readCache: () => Promise.resolve(null),
    writeCache: (_id, value) => {
      written.push(value);
      return Promise.resolve();
    },
    callTool: (name, args) => {
      calls.push(`${name}:${JSON.stringify(args)}`);
      if (name === 'search') {
        return Promise.resolve({
          results: [
            { id: 'other', title: 'Serata altrove', url: 'https://www.vibeevents.it/eventi/other' },
            { id: 'e1', title: event.title, url: event.url },
          ],
        });
      }
      if (args.id === 'other') {
        return Promise.resolve({
          id: 'other',
          title: 'Serata altrove',
          text: '',
          url: 'https://www.vibeevents.it/eventi/other',
        });
      }
      return Promise.resolve(event);
    },
    now: () => now,
    ...overrides,
  };
  return { deps, calls, written };
}

Deno.test('senza utente autenticato risponde 401 e non chiama Vibe Events', async () => {
  const { deps, calls } = makeDeps({ getUserId: () => Promise.resolve(null) });
  const response = await handleVibeEvents(request(), deps);
  assertEquals(response.status, 401);
  assertEquals(calls.length, 0);
});

Deno.test('un venueId non valido è un 400', async () => {
  const { deps } = makeDeps();
  assertEquals((await handleVibeEvents(request({ venueId: 'x' }), deps)).status, 400);
});

Deno.test('uno spot o un locale sconosciuto non viene mai cercato fuori', async () => {
  const { deps, calls } = makeDeps({ getVenueName: () => Promise.resolve(null) });
  assertEquals(await (await handleVibeEvents(request(), deps)).json(), { event: null });
  assertEquals(calls.length, 0);
});

Deno.test(
  'cerca il locale, salta gli eventi di altri posti e mette in cache il primo che lo nomina',
  async () => {
    const { deps, calls, written } = makeDeps();
    const body = await (await handleVibeEvents(request(), deps)).json();
    assertEquals(body.event, {
      title: event.title,
      url: event.url,
      category: 'Clubbing',
      vibe: 'Techno',
      imageUrl: 'https://cdn.vibeevents.it/e1.jpg',
      date: null,
    });
    assertEquals(calls[0], 'search:{"query":"Magazzini Generali"}');
    assertEquals(calls.length, 3);
    assertEquals(written, [body.event]);
  },
);

Deno.test('una cache più giovane di 6 ore risponde senza chiamare Vibe Events', async () => {
  const cached: CachedEvent = {
    event: null,
    fetchedAt: new Date(now.getTime() - CACHE_TTL_MS + 1000),
  };
  const { deps, calls } = makeDeps({ readCache: () => Promise.resolve(cached) });
  assertEquals(await (await handleVibeEvents(request(), deps)).json(), { event: null });
  assertEquals(calls.length, 0);
});

Deno.test('se Vibe Events non risponde tiene la cache vecchia e non la sovrascrive', async () => {
  const old = {
    title: 'Vecchia',
    url: 'https://www.vibeevents.it/eventi/v',
    category: null,
    vibe: null,
    imageUrl: null,
    date: null,
  };
  const { deps, written } = makeDeps({
    readCache: () =>
      Promise.resolve({ event: old, fetchedAt: new Date(now.getTime() - CACHE_TTL_MS * 2) }),
    callTool: () => Promise.reject(new Error('VIBE_HTTP_429')),
  });
  assertEquals(await (await handleVibeEvents(request(), deps)).json(), { event: old });
  assertEquals(written.length, 0);
});

Deno.test('nessun evento che nomina il locale: salva null in cache', async () => {
  const { deps, written } = makeDeps({ getVenueName: () => Promise.resolve('Plastic') });
  assertEquals(await (await handleVibeEvents(request(), deps)).json(), { event: null });
  assertEquals(written, [null]);
});
