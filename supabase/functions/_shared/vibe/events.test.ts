import { assertEquals } from 'jsr:@std/assert@1';

import { belongsToVenue, parseEvent, parseSearchHits } from './events.ts';
import { toolPayload } from './mcp.ts';

Deno.test('legge i risultati di search nel formato standard dei connettori', () => {
  assertEquals(
    parseSearchHits({
      results: [
        { id: 'e1', title: 'Techno night', url: 'https://www.vibeevents.it/e/1' },
        { x: 1 },
      ],
    }),
    [{ id: 'e1', title: 'Techno night', url: 'https://www.vibeevents.it/e/1' }],
  );
  assertEquals(parseSearchHits('niente'), []);
});

Deno.test('di un evento prende tipo, vibe, foto e link da metadata', () => {
  const event = parseEvent(
    {
      id: 'e1',
      title: 'Techno night',
      text: 'Luogo: Arena Club',
      url: 'https://www.vibeevents.it/e/1',
      metadata: {
        category: 'Clubbing',
        vibe: ['Techno', 'Underground'],
        image: 'https://cdn.vibe.it/e1.jpg',
        date: '2026-12-19',
      },
    },
    { id: 'e1', title: 'Techno night', url: null },
  );
  assertEquals(event?.category, 'Clubbing');
  assertEquals(event?.vibe, 'Techno, Underground');
  assertEquals(event?.imageUrl, 'https://cdn.vibe.it/e1.jpg');
  assertEquals(event?.date, '2026-12-19');
});

Deno.test(
  'senza metadata legge le righe "Categoria:" e una foto nel testo; nessuna foto se non c’è',
  () => {
    const withPhoto = parseEvent(
      {
        title: 'Aperitivo',
        text: 'Categoria: Aperitivo\nVibe: Chill\nhttps://cdn.vibe.it/a.webp',
        url: 'https://www.vibeevents.it/e/2',
      },
      { id: 'e2', title: '', url: null },
    );
    assertEquals(
      [withPhoto?.category, withPhoto?.vibe, withPhoto?.imageUrl],
      ['Aperitivo', 'Chill', 'https://cdn.vibe.it/a.webp'],
    );
    const noPhoto = parseEvent(
      { title: 'Live', text: 'Categoria: Live', url: 'https://www.vibeevents.it/e/3' },
      { id: 'e3', title: '', url: null },
    );
    assertEquals(noPhoto?.imageUrl, null);
  },
);

Deno.test('senza un link https non mostriamo l’evento (va citato)', () => {
  assertEquals(
    parseEvent({ title: 'X', text: '' }, { id: 'e', title: 'X', url: 'http://insicuro' }),
    null,
  );
});

Deno.test(
  'tiene solo gli eventi che nominano il locale, senza badare ad accenti e maiuscole',
  () => {
    assertEquals(
      belongsToVenue({ title: 'Notte', text: 'Luogo: ARENA Club, Milano' }, 'Arena Club'),
      true,
    );
    assertEquals(
      belongsToVenue({ title: 'Notte', text: 'Luogo: Altro posto' }, 'Arena Club'),
      false,
    );
    assertEquals(belongsToVenue({ title: 'Notte al Café', text: '' }, 'Cafe'), true);
  },
);

Deno.test('il payload di un tool: structuredContent, altrimenti il JSON del primo testo', () => {
  assertEquals(toolPayload({ structuredContent: { a: 1 } }), { a: 1 });
  assertEquals(toolPayload({ content: [{ type: 'text', text: '{"b":2}' }] }), { b: 2 });
  assertEquals(toolPayload({ content: [{ type: 'text', text: 'ciao' }] }), 'ciao');
});
