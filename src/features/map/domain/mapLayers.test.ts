import {
  buildMapLayers,
  featuredHotSpot,
  friendFacesOf,
  mergeMapRows,
  shownFaceIds,
  type HotSpotVenue,
  type MapVenue,
} from './mapLayers';

const venue = (overrides: Partial<MapVenue> & { venueId: string }): MapVenue => ({
  name: `Locale ${overrides.venueId}`,
  kind: 'club',
  lat: 45.46,
  lng: 9.19,
  typicalLevel: 0,
  goingBand: 'pochi',
  maybeBand: 'pochi',
  isHotSpot: false,
  isSponsored: false,
  friendsGoing: null,
  friendIds: null,
  friendsCount: null,
  isSpot: false,
  ...overrides,
});

const ids = (rows: MapVenue[]) => rows.map((row) => row.venueId);

describe('buildMapLayers (strato generale)', () => {
  it('3 righe con is_hot_spot = true diventano 3 punti caldi, nello stesso ordine', () => {
    const layers = buildMapLayers([
      venue({ venueId: 'a', isHotSpot: true, goingBand: '3–10' }),
      venue({ venueId: 'b', isHotSpot: true, goingBand: '10–20' }),
      venue({ venueId: 'c', isHotSpot: true, goingBand: '3–10' }),
    ]);
    expect(ids(layers.hotSpots)).toEqual(['a', 'b', 'c']);
  });

  it('un locale con fascia visibile è un punto caldo, qualunque sia il suo livello "di solito"', () => {
    const layers = buildMapLayers([
      venue({ venueId: 'hot', isHotSpot: true, goingBand: '3–10', typicalLevel: 2 }),
    ]);
    expect(layers).toMatchObject({
      hotSpots: [expect.objectContaining({ venueId: 'hot' })],
      spots: [],
      friendOnly: [],
    });
  });

  it('righe con solo il livello "di solito" (nessun punto caldo) non disegnano nessun marker', () => {
    const layers = buildMapLayers([
      venue({ venueId: 'few', typicalLevel: 2 }),
      venue({ venueId: 'quiet', typicalLevel: 1 }),
      venue({ venueId: 'full', typicalLevel: 3 }),
      venue({ venueId: 'empty', typicalLevel: 0 }),
    ]);
    expect(layers).toMatchObject({ hotSpots: [], spots: [], friendOnly: [] });
  });

  it('un locale sponsorizzato senza affluenza né typical non disegna nulla sulla mappa', () => {
    const layers = buildMapLayers([venue({ venueId: 'ad', isSponsored: true })]);
    expect(layers).toMatchObject({ hotSpots: [], spots: [], friendOnly: [] });
  });

  it('mantiene l’ordine ricevuto dal server', () => {
    const layers = buildMapLayers([
      venue({ venueId: 'b', isHotSpot: true, goingBand: '3–10' }),
      venue({ venueId: 'a', isHotSpot: true, goingBand: '3–10' }),
    ]);
    expect(ids(layers.hotSpots)).toEqual(['b', 'a']);
  });
});

describe('friendFacesOf', () => {
  it('abbina handle e id nello stesso ordine', () => {
    expect(friendFacesOf(['volpe.viola', 'orso.grigio'], ['u-volpe', 'u-orso'])).toEqual([
      { userId: 'u-volpe', handle: 'volpe.viola' },
      { userId: 'u-orso', handle: 'orso.grigio' },
    ]);
  });

  it('senza id (vista generale) non produce volti', () => {
    expect(friendFacesOf(['volpe.viola'], null)).toEqual([]);
  });
});

describe('shownFaceIds', () => {
  it('chiede solo le foto che le righe disegnano (i primi due volti), non tutti gli amici', () => {
    const rows = [{ friendIds: ['a', 'b', 'c'] }, { friendIds: ['d'] }, { friendIds: null }];
    expect(shownFaceIds(rows, 2)).toEqual(['a', 'b', 'd']);
  });
});

const friendRow = (id: string, handle: string, overrides: Partial<MapVenue> = {}) =>
  venue({
    venueId: id,
    name: id[0]?.toUpperCase() + id.slice(1),
    friendsCount: 1,
    friendsGoing: [handle],
    friendIds: [`u-${handle}`],
    ...overrides,
  });

describe('mergeMapRows', () => {
  it('fasce e punto caldo vengono dalla mappa generale, gli amici dalla mappa amici', () => {
    const general = [
      venue({ venueId: 'arena', isHotSpot: true, goingBand: '30–50', maybeBand: '10–20' }),
    ];
    const friends = [
      friendRow('arena', 'volpe.viola', {
        goingBand: 'pochi',
        maybeBand: 'pochi',
        isHotSpot: false,
      }),
    ];
    expect(mergeMapRows(general, friends)).toEqual([
      expect.objectContaining({
        venueId: 'arena',
        isHotSpot: true,
        goingBand: '30–50',
        maybeBand: '10–20',
        friendsGoing: ['volpe.viola'],
        friendIds: ['u-volpe.viola'],
        friendsCount: 1,
      }),
    ]);
  });

  it('un locale della generale senza amici resta senza amici', () => {
    const merged = mergeMapRows([venue({ venueId: 'a', isHotSpot: true })], []);
    expect(merged[0]).toMatchObject({ friendsGoing: null, friendIds: null, friendsCount: null });
  });

  it('un locale con amici che la generale non elenca si aggiunge senza fasce né punto caldo', () => {
    const merged = mergeMapRows([], [friendRow('bar', 'gatto.blu', { isHotSpot: true })]);
    expect(merged).toEqual([
      expect.objectContaining({
        venueId: 'bar',
        isHotSpot: false,
        goingBand: null,
        maybeBand: null,
        friendsCount: 1,
      }),
    ]);
  });

  it('i locali della mappa amici senza amici non entrano', () => {
    expect(mergeMapRows([], [venue({ venueId: 'x', friendsCount: 0 })])).toEqual([]);
  });

  it('mantiene l’ordine della generale', () => {
    const merged = mergeMapRows([venue({ venueId: 'b' }), venue({ venueId: 'a' })], []);
    expect(ids(merged)).toEqual(['b', 'a']);
  });
});

describe('buildMapLayers (amici sulla stessa mappa)', () => {
  const rows = mergeMapRows(
    [
      venue({ venueId: 'arena', name: 'Arena', isHotSpot: true, goingBand: '10–20' }),
      venue({ venueId: 'quiet', name: 'Quiet', typicalLevel: 1 }),
    ],
    [
      friendRow('arena', 'volpe.viola'),
      friendRow('quiet', 'orso.grigio', { friendsCount: 2, friendsGoing: ['orso.grigio', 'a.b'] }),
      friendRow('bar', 'gatto.blu'),
    ],
  );

  it('il punto caldo con amici resta un punto caldo e porta i suoi volti', () => {
    const layers = buildMapLayers(rows);
    expect(ids(layers.hotSpots)).toEqual(['arena']);
    expect(layers.hotSpots[0]?.friendsGoing).toEqual(['volpe.viola']);
  });

  it('un locale con amici ma senza punto caldo va tra i soli-volti, anche se non era nella generale', () => {
    expect(ids(buildMapLayers(rows).friendOnly)).toEqual(['quiet', 'bar']);
  });

  it('un locale senza amici e senza punto caldo non disegna nulla', () => {
    const layers = buildMapLayers([venue({ venueId: 'q', typicalLevel: 2 })]);
    expect(layers).toMatchObject({ hotSpots: [], spots: [], friendOnly: [] });
  });

  it('elenca i locali degli amici per numero di amici decrescente, poi per nome', () => {
    expect(buildMapLayers(rows).friendVenues).toEqual([
      expect.objectContaining({ venueId: 'quiet', count: 2 }),
      expect.objectContaining({ venueId: 'arena', count: 1 }),
      expect.objectContaining({ venueId: 'bar', count: 1 }),
    ]);
  });

  it('senza amici la lista è vuota', () => {
    expect(buildMapLayers([]).friendVenues).toEqual([]);
  });
});

describe('spot (strato "stasera", mai con numeri sotto k)', () => {
  const spot = (id: string, overrides: Partial<MapVenue> = {}) =>
    venue({
      venueId: id,
      kind: 'spot',
      isSpot: true,
      goingBand: null,
      maybeBand: null,
      ...overrides,
    });

  it('uno spot sotto k va nello strato spot, non tra i punti caldi', () => {
    const layers = buildMapLayers([spot('s1'), venue({ venueId: 'v', typicalLevel: 2 })]);
    expect(ids(layers.spots)).toEqual(['s1']);
    expect(layers.hotSpots).toEqual([]);
  });

  it('a 3 dichiarazioni lo spot è un punto caldo normale, non più uno spot', () => {
    const layers = buildMapLayers([
      spot('s1', { isHotSpot: true, goingBand: '3–10', maybeBand: 'pochi' }),
    ]);
    expect(ids(layers.hotSpots)).toEqual(['s1']);
    expect(layers.spots).toEqual([]);
  });

  it('un punto caldo senza fasce non esiste: non si disegna con un "pochi" inventato', () => {
    const layers = buildMapLayers([spot('odd', { isHotSpot: true })]);
    expect(layers.hotSpots).toEqual([]);
  });

  it('uno spot sotto k con amici resta uno spot, senza numeri, e porta i volti', () => {
    const rows = mergeMapRows(
      [spot('s1'), spot('s2')],
      [
        friendRow('s1', 'volpe.viola', {
          kind: 'spot',
          isSpot: true,
          goingBand: null,
          maybeBand: null,
        }),
      ],
    );
    const layers = buildMapLayers(rows);
    expect(ids(layers.spots)).toEqual(['s1', 's2']);
    expect(ids(layers.friendOnly)).toEqual([]);
    expect(layers.friendVenues.map((row) => row.venueId)).toEqual(['s1']);
  });
});

describe('featuredHotSpot', () => {
  const hot = (venueId: string, goingBand: HotSpotVenue['goingBand'], name = venueId) =>
    venue({ venueId, name, isHotSpot: true, goingBand, maybeBand: 'pochi' }) as HotSpotVenue;

  it('sceglie il punto caldo con la fascia dei "Ci vado" più alta', () => {
    const rows = [hot('a', '3–10'), hot('b', '30–50'), hot('c', '10–20')];
    expect(featuredHotSpot(rows, [])?.venueId).toBe('b');
  });

  it('a parità di fascia vince il nome in ordine alfabetico, così la card non salta da un giro all’altro', () => {
    const rows = [hot('z', '10–20', 'Zeta'), hot('a', '10–20', 'Alfa')];
    expect(featuredHotSpot(rows, [])?.venueId).toBe('a');
  });

  it('salta i locali già mostrati da un’altra card (la mia serata, la sponsorizzata)', () => {
    const rows = [hot('a', '30–50'), hot('b', '10–20')];
    expect(featuredHotSpot(rows, ['a'])?.venueId).toBe('b');
  });

  it('senza punti caldi non c’è nessuna card', () => {
    expect(featuredHotSpot([], [])).toBeNull();
  });
});
