import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { useCoarsePositionStore } from '@/features/profile/location';
import { renderApp } from '@/test/appFlows';
import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));

const DETAIL = {
  venue_id: 'arena',
  name: 'Arena Club',
  kind: 'club',
  address: 'Via Test 1, Milano',
  opening_hours: null,
  google_place_id: 'ChIJabc',
  lat: 45.4642,
  lng: 9.19,
  city_slug: 'milano',
  city_name: 'Milano',
  country: 'IT',
  timezone: 'Europe/Rome',
  taxi_number: '+39 02 8585',
};

const HIDDEN = { avg_age: null, female_pct: null, male_pct: null };
const SHOWN = { avg_age: 23, female_pct: 52, male_pct: 48 };

const stats = (overrides: Record<string, unknown> = {}) => ({
  going_band: 'pochi',
  maybe_band: 'pochi',
  ...HIDDEN,
  other_pct: null,
  friends: [],
  is_sponsored: false,
  ...overrides,
});

const mapRow = {
  venue_id: 'arena',
  name: 'Arena Club',
  kind: 'club',
  lat: 45.46,
  lng: 9.19,
  typical_level: 3,
  going_band: '3–10',
  maybe_band: 'pochi',
  is_hot_spot: true,
  is_sponsored: false,
  friends_going: null,
  friends_going_ids: null,
  friends_count: null,
};

const declarationRow = (intent: 'going' | 'maybe') => ({
  declaration_id: 'd1',
  venue_id: 'arena',
  venue_name: 'Arena Club',
  event_id: null,
  intent,
  expires_at: '2026-11-07T04:00:00Z',
});

const POST_TARGET = {
  night_id: 'n1',
  event_id: null,
  venue_name: 'Arena Club',
  night_date: '2026-11-06',
  room_id: null,
};

// Stand-in for the server: remembers the one active declaration, like get_my_declaration/declare.
function seedBackend(
  options: {
    stats?: (segment: string) => unknown;
    mine?: 'going' | 'maybe';
    detail?: Record<string, unknown>;
    xceed?: Record<string, unknown>[];
  } = {},
) {
  let mine: ReturnType<typeof declarationRow> | null = options.mine
    ? declarationRow(options.mine)
    : null;
  setFakeRpc({
    get_venue_detail: [{ ...DETAIL, ...options.detail }],
    get_venue_stats: (args: unknown) => [
      options.stats?.((args as { p_segment: string }).p_segment) ?? stats(),
    ],
    get_my_declaration: () => (mine ? [mine] : []),
    get_post_target: () => (mine ? [POST_TARGET] : []),
    get_story_posts: [],
    declare: (args: unknown) => {
      mine = declarationRow((args as { p_intent: 'going' | 'maybe' }).p_intent);
      return 'd1';
    },
    undeclare: () => {
      mine = null;
      return null;
    },
    get_active_cities: [
      { slug: 'milano', name: 'Milano', country: 'IT', lat: 45.46, lng: 9.19, default_zoom: 13 },
    ],
    get_city_map: [mapRow],
    get_stories: [],
    get_recommended_venue: [],
    get_external_events: options.xceed ?? [],
  });
}

const pillName = (intent: 'going' | 'maybe') =>
  `map:cards.own.a11y({"venue":"Arena Club","intent":"map:own.${intent}"})`;

const XCEED_NIGHT = {
  event_id: 'x1',
  title: 'Techno Night',
  venue_name: 'Arena Club',
  venue_id: 'arena',
  starts_at: '2026-12-22T22:00:00+00:00',
  ends_at: '2026-12-23T04:00:00+00:00',
  image_url: 'https://images.xceed.me/poster.jpg',
  url: 'https://xceed.me/x1',
  source: 'xceed',
  genres: ['Techno'],
  lineup: ['Anna'],
  about: null,
  lat: 45.46,
  lng: 9.19,
};

describe('serata Xceed nel dettaglio del locale', () => {
  it('la serata scelta porta la sua locandina come prima foto e i suoi dettagli', async () => {
    seedBackend({
      detail: { photo_url: 'https://lh3.googleusercontent.com/p/a' },
      xceed: [XCEED_NIGHT],
    });
    await renderApp('ready', '/venue/arena?xceed=x1');
    expect(await screen.findByText('venue:xceed.label')).toBeOnTheScreen();
    expect(screen.getByText('Techno Night')).toBeOnTheScreen();
    expect(screen.getByText('Techno')).toBeOnTheScreen();
    const pages = screen.getAllByTestId(/^venue-cover-page-/);
    expect(pages.map((page) => page.props.testID)).toEqual([
      'venue-cover-page-poster',
      'venue-cover-page-photo',
    ]);
  });

  it('senza serata il locale resta com’era', async () => {
    seedBackend({ xceed: [XCEED_NIGHT] });
    await renderApp('ready', '/venue/arena');
    expect(await screen.findByText('venue:who.hidden.going')).toBeOnTheScreen();
    expect(screen.queryByText('venue:xceed.label')).toBeNull();
  });
});

describe('dettaglio locale e dichiarazione', () => {
  beforeEach(() => {
    jest
      .mocked(Location.getForegroundPermissionsAsync)
      .mockResolvedValue({ granted: false } as never);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('statistiche k-anonime', () => {
    it('con 2 dichiarati: fascia "pochi" e statistiche nascoste', async () => {
      seedBackend();
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('venue:who.hidden.going')).toBeOnTheScreen();
      expect(screen.getAllByText('ui:band.few')).toHaveLength(2);
      expect(screen.queryByText(/ui:age.years/)).toBeNull();
    });

    it('con 3 dichiarati: fascia "3–10", età media e genere visibili', async () => {
      seedBackend({ stats: () => stats({ going_band: '3–10', ...SHOWN }) });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('ui:age.years({"age":23})')).toBeOnTheScreen();
      expect(screen.getByText('3–10')).toBeOnTheScreen();
      expect(screen.getByTestId('gender-female')).toBeOnTheScreen();
    });

    it('il segmento Forse resta nascosto anche se i "Ci vado" sono visibili', async () => {
      seedBackend({
        stats: (segment) =>
          stats({
            going_band: '10–20',
            maybe_band: 'pochi',
            ...(segment === 'maybe' ? HIDDEN : SHOWN),
          }),
      });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('ui:age.years({"age":23})')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'venue:who.segment.maybe' }));
      expect(await screen.findByText('venue:who.hidden.maybe')).toBeOnTheScreen();
      expect(screen.queryByText(/ui:age.years/)).toBeNull();
      expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_venue_stats', {
        p_venue_id: 'arena',
        p_segment: 'maybe',
      });
    });

    // Like the Edge Function: only the ids in `visible` come back signed.
    const signAvatars = (visible: string[]) =>
      fakeSupabase.functions.invoke.mockImplementation(async (name: string, options?: unknown) => {
        if (name !== 'avatar-urls') return { data: null, error: null };
        const ids = (options as { body: { userIds: string[] } }).body.userIds;
        const urls = ids
          .filter((id) => visible.includes(id))
          .map((userId) => ({ userId, url: `https://signed.test/a/${userId}` }));
        return { data: { urls }, error: null };
      });

    it('con la forma precedente della RPC (amici senza user_id) la schermata si vede con le iniziali', async () => {
      seedBackend({
        stats: () =>
          stats({
            friends: [
              { handle: 'volpe.viola', age_band: '18-24', gender: 'female', intent: 'going' },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByTestId('friend-faces')).toBeOnTheScreen();
      expect(screen.getByText('V', { includeHiddenElements: true })).toBeOnTheScreen();
      expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
    });

    it('le foto degli amici: firmata per chi la rende visibile, iniziale per gli altri, una sola richiesta', async () => {
      signAvatars(['u-volpe']);
      seedBackend({
        stats: () =>
          stats({
            friends: [
              {
                user_id: 'u-volpe',
                handle: 'volpe.viola',
                age_band: '18-24',
                gender: 'female',
                intent: 'going',
              },
              {
                user_id: 'u-orso',
                handle: 'orso.grigio',
                age_band: '25-34',
                gender: 'male',
                intent: 'maybe',
              },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      await screen.findByTestId('friend-faces');
      await waitFor(() =>
        expect(screen.getAllByTestId('avatar-image', { includeHiddenElements: true })).toHaveLength(
          1,
        ),
      );
      expect(screen.getByText('O', { includeHiddenElements: true })).toBeOnTheScreen();
      const calls = fakeSupabase.functions.invoke.mock.calls.filter(
        ([name]) => name === 'avatar-urls',
      );
      expect(calls).toHaveLength(1);
      expect(calls[0]?.[1]).toEqual({ body: { userIds: ['u-orso', 'u-volpe'] } });
    });

    it('elenca gli amici che ci vanno', async () => {
      seedBackend({
        stats: () =>
          stats({
            friends: [
              {
                user_id: 'u-volpe',
                handle: 'volpe.viola',
                age_band: '18-24',
                gender: 'female',
                intent: 'going',
              },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('venue:friends.title')).toBeOnTheScreen();
      expect(
        screen.getByLabelText('ui:profileLink.open({"handle":"@volpe.viola"})'),
      ).toBeOnTheScreen();
    });

    it('senza amici che ci vanno non c’è nessun blocco "I tuoi amici"', async () => {
      seedBackend();
      await renderApp('ready', '/venue/arena');
      await screen.findByRole('button', { name: 'venue:declare.going' });
      expect(screen.queryByText('venue:friends.title')).toBeNull();
      expect(screen.queryByText('venue:friends.empty')).toBeNull();
    });
  });

  describe('foto di copertina', () => {
    it('con photo_url mostra la foto e la didascalia in testa al dettaglio', async () => {
      seedBackend({ detail: { photo_url: 'https://lh3.googleusercontent.com/p/abc' } });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByTestId('venue-cover-photo')).toBeOnTheScreen();
      expect(screen.getByText('venue:cover.caption')).toBeOnTheScreen();
    });

    it('una serata creata da un utente mostra il suo banner, firmato dal server', async () => {
      seedBackend({ detail: { kind: 'spot', google_place_id: 'spot:abc', photo_url: null } });
      fakeSupabase.functions.invoke.mockImplementation(async (name: string) => ({
        data:
          name === 'spot-banner-urls'
            ? { urls: [{ venueId: 'arena', url: 'https://signed.test/b' }] }
            : { urls: [] },
        error: null,
      }));
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByTestId('venue-cover-image')).toHaveProp('source', [
        { uri: 'https://signed.test/b' },
      ]);
      expect(fakeSupabase.functions.invoke).toHaveBeenCalledWith('spot-banner-urls', {
        body: { venueIds: ['arena'] },
      });
    });

    it('un locale del catalogo non chiede mai un banner', async () => {
      seedBackend({ detail: { photo_url: null } });
      await renderApp('ready', '/venue/arena');
      await screen.findByText('Arena Club');
      expect(fakeSupabase.functions.invoke).not.toHaveBeenCalledWith(
        'spot-banner-urls',
        expect.anything(),
      );
    });

    it('senza photo_url il dettaglio resta com’è', async () => {
      seedBackend({ detail: { photo_url: null } });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('Arena Club')).toBeOnTheScreen();
      expect(screen.queryByTestId('venue-cover-photo')).toBeNull();
    });
  });

  describe('layout a riquadri', () => {
    beforeEach(() => useCoarsePositionStore.setState({ cell: null }));

    it('mostra i due riquadri con le fasce, mai un numero esatto di persone', async () => {
      seedBackend({ stats: () => stats({ going_band: '20–30', maybe_band: '3–10' }) });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('20–30')).toBeOnTheScreen();
      expect(screen.getByText('3–10')).toBeOnTheScreen();
      expect(screen.getByText('venue:tiles.going')).toBeOnTheScreen();
      expect(screen.getByText('venue:tiles.maybe')).toBeOnTheScreen();
      expect(screen.queryByText(/^\d+$/)).toBeNull();
    });

    it('con meno di 3 persone i riquadri dicono "pochi"', async () => {
      seedBackend();
      await renderApp('ready', '/venue/arena');
      await screen.findByText('venue:tiles.going');
      expect(screen.getAllByText('ui:band.few')).toHaveLength(2);
    });

    it('lo stato di apertura arriva dagli orari del locale', async () => {
      seedBackend({ detail: { opening_hours: { periods: [{ open: { day: 0, hour: 0 } }] } } });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('venue:status.openNoClose')).toBeOnTheScreen();
    });

    it('senza posizione attiva non c’è la distanza', async () => {
      useCoarsePositionStore.setState({ cell: { lat: 45.4641, lng: 9.1901 } });
      seedBackend();
      await renderApp('ready', '/venue/arena');
      await screen.findByText('Via Test 1, Milano');
      expect(screen.queryByText(/venue:distance/)).toBeNull();
    });

    it('con la posizione attiva la distanza è arrotondata a 500 m', async () => {
      jest
        .mocked(Location.getForegroundPermissionsAsync)
        .mockResolvedValue({ granted: true } as never);
      jest
        .mocked(Location.getCurrentPositionAsync)
        .mockResolvedValue({ coords: { latitude: 45.4641, longitude: 9.1901 } } as never);
      seedBackend();
      await renderApp('ready', '/venue/arena', { location_opt_in: true });
      expect(
        await screen.findByText('Via Test 1, Milano · venue:distance({"km":"0,5"})'),
      ).toBeOnTheScreen();
    });

    it('il tocco su un amico del locale apre il suo profilo', async () => {
      seedBackend({
        stats: () =>
          stats({
            friends: [
              {
                user_id: 'u-volpe',
                handle: 'volpe.viola',
                age_band: '18-24',
                gender: 'female',
                intent: 'going',
              },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      const [link] = await screen.findAllByLabelText(
        'ui:profileLink.open({"handle":"@volpe.viola"})',
      );
      await fireEvent.press(link!);
      expect(
        await screen.findByRole('header', { name: 'friends:publicProfile.title' }),
      ).toBeOnTheScreen();
    });

    it('"Vedi tutti" compare solo con più di 6 amici e apre la lista amici', async () => {
      const friend = (index: number) => ({
        user_id: `u-${index}`,
        handle: `amico${index}`,
        age_band: '18-24',
        gender: 'female',
        intent: 'going',
      });
      seedBackend({ stats: () => stats({ friends: [0, 1, 2, 3, 4, 5, 6].map(friend) }) });
      await renderApp('ready', '/venue/arena');
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:friends.seeAll' }));
      expect(await screen.findByText('friends:hint')).toBeOnTheScreen();
    });

    it('con pochi amici "Vedi tutti" non c’è', async () => {
      seedBackend({
        stats: () =>
          stats({
            friends: [
              {
                user_id: 'u-volpe',
                handle: 'volpe.viola',
                age_band: '18-24',
                gender: 'female',
                intent: 'going',
              },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      await screen.findByText('venue:friends.title');
      expect(screen.queryByRole('button', { name: 'venue:friends.seeAll' })).toBeNull();
    });
  });

  describe('ordine della pagina', () => {
    const textsInOrder = (node: unknown): string[] => {
      if (typeof node === 'string') return [node];
      if (Array.isArray(node)) return node.flatMap(textsInOrder);
      const children = (node as { children?: unknown } | null)?.children;
      return children ? textsInOrder(children) : [];
    };

    it('sotto nome e stato: fasce, "I tuoi amici", i due bottoni; poi statistiche e "Andare e tornare"', async () => {
      seedBackend({
        stats: () =>
          stats({
            friends: [
              {
                user_id: 'u-volpe',
                handle: 'volpe.viola',
                age_band: '18-24',
                gender: 'female',
                intent: 'going',
              },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      await screen.findByText('venue:friends.title');
      const texts = textsInOrder(screen.toJSON());
      const at = (text: string) => texts.indexOf(text);
      const order = [
        at('Arena Club'),
        at('venue:tiles.going'),
        at('venue:friends.title'),
        at('venue:declare.going'),
        at('venue:declare.maybe'),
        at('venue:transport.title'),
      ];
      expect(order.every((index) => index >= 0)).toBe(true);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it('non c’è più la barra fissa in basso: i bottoni sono nella pagina', async () => {
      seedBackend();
      await renderApp('ready', '/venue/arena');
      await screen.findByRole('button', { name: 'venue:declare.going' });
      expect(screen.queryByRole('button', { name: 'venue:cta' })).toBeNull();
    });
  });

  describe('"La tua serata"', () => {
    it('da "Altre opzioni" il foglio mostra titolo, card, Andare e tornare e amici della serata', async () => {
      seedBackend({
        mine: 'going',
        stats: () =>
          stats({
            friends: [
              {
                user_id: 'u-volpe',
                handle: 'volpe.viola',
                age_band: '18-24',
                gender: 'female',
                intent: 'going',
              },
            ],
          }),
      });
      await renderApp('ready', '/venue/arena');
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:declare.more' }));
      expect(await screen.findByText('venue:yourNight.friends({"count":1})')).toBeOnTheScreen();
      expect(screen.getByText('venue:yourNight.transport.uber')).toBeOnTheScreen();
      expect(screen.queryByText(/condivid|share/i)).toBeNull();
    });
  });

  describe('sito web', () => {
    it('con website_uri mostra la riga "Sito web" che apre il sito', async () => {
      seedBackend({ detail: { website_uri: 'https://www.arena.it/' } });
      const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('www.arena.it')).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('www.arena.it'));
      expect(open).toHaveBeenCalledWith('https://www.arena.it/');
    });

    it('senza website_uri la riga non c’è', async () => {
      seedBackend({ detail: { website_uri: null } });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByText('Arena Club')).toBeOnTheScreen();
      expect(screen.queryByText('venue:website.label')).toBeNull();
    });
  });

  describe('andare e tornare', () => {
    it('Uber apre il link di andata e, dopo il cambio, quello di ritorno', async () => {
      seedBackend();
      const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      await renderApp('ready', '/venue/arena');
      await fireEvent.press(await screen.findByText('venue:transport.badge.uber'));
      expect(open).toHaveBeenLastCalledWith(expect.stringContaining('pickup=my_location'));
      await fireEvent.press(screen.getByRole('button', { name: 'venue:transport.back' }));
      await fireEvent.press(screen.getByText('venue:transport.badge.uber'));
      expect(open).toHaveBeenLastCalledWith(expect.stringContaining('pickup[latitude]=45.4642'));
    });

    it('il taxi ha la cornetta al posto della parola "Chiama" e lo dice a voce', async () => {
      seedBackend();
      await renderApp('ready', '/venue/arena');
      await screen.findByText('venue:transport.badge.taxi');
      expect(screen.getByTestId('icon-phone', { includeHiddenElements: true })).toBeOnTheScreen();
      expect(screen.queryByText('venue:transport.action.call')).toBeNull();
      expect(
        screen.getByRole('link', {
          name: 'venue:transport.a11y.call({"name":"venue:transport.name.taxi({\\"city\\":\\"Milano\\"})","number":"+39 02 8585"})',
        }),
      ).toBeOnTheScreen();
    });

    it('il taxi chiama il numero della città', async () => {
      seedBackend();
      const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      await renderApp('ready', '/venue/arena');
      await fireEvent.press(await screen.findByText('venue:transport.badge.taxi'));
      expect(open).toHaveBeenCalledWith('tel:+39028585');
    });
  });

  describe('dichiarazione', () => {
    it('dalla mappa alla dichiarazione in 2 tap: compare la card "La tua serata"', async () => {
      seedBackend();
      await renderApp('ready', '/map');
      await fireEvent.press(
        await screen.findByRole('button', {
          name: 'ui:hotSpot.a11y({"venue":"Arena Club","going":"3–10","maybe":"ui:band.few"})',
        }),
      ); // tap 1
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:declare.going' })); // tap 2
      await waitFor(() =>
        expect(fakeSupabase.rpc).toHaveBeenCalledWith('declare', {
          p_intent: 'going',
          p_venue_id: 'arena',
        }),
      );
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:back' }));
      expect(await screen.findByRole('button', { name: pillName('going') })).toBeOnTheScreen();
    });

    it('Modifica cambia l’intenzione e la card si aggiorna senza riavvio', async () => {
      seedBackend({ mine: 'going' });
      await renderApp('ready', '/map');
      await fireEvent.press(await screen.findByRole('button', { name: pillName('going') }));
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:declare.maybe' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:back' }));
      expect(await screen.findByRole('button', { name: pillName('maybe') })).toBeOnTheScreen();
    });

    it('Annulla toglie la dichiarazione: sparisce la card', async () => {
      seedBackend({ mine: 'going' });
      await renderApp('ready', '/map');
      await fireEvent.press(await screen.findByRole('button', { name: pillName('going') }));
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:declare.cancel' }));
      await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.confirmYes' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:back' }));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: pillName('going') })).toBeNull(),
      );
    });
  });

  describe('aggiornamento dei dati Google', () => {
    it('apro un locale: chiede al server di aggiornarlo e poi mostra il sito web', async () => {
      let websiteUri: string | null = null;
      seedBackend();
      setFakeRpc({
        ...{ get_venue_detail: () => [{ ...DETAIL, website_uri: websiteUri }] },
        get_venue_stats: [stats()],
        get_city_map: [mapRow],
        get_active_cities: [
          {
            slug: 'milano',
            name: 'Milano',
            country: 'IT',
            lat: 45.46,
            lng: 9.19,
            default_zoom: 13,
          },
        ],
        get_stories: [],
        get_story_posts: [],
        get_recommended_venue: [],
      });
      fakeSupabase.functions.invoke.mockImplementation(async () => {
        websiteUri = 'https://www.arenaclub.it';
        return { data: { refreshed: true }, error: null };
      });
      await renderApp('ready', '/venue/arena');
      await screen.findByText('Arena Club');
      expect(await screen.findByText('www.arenaclub.it')).toBeOnTheScreen();
      expect(fakeSupabase.functions.invoke).toHaveBeenCalledTimes(1);
      expect(fakeSupabase.functions.invoke).toHaveBeenCalledWith('places-detail', {
        body: { venue_id: 'arena' },
      });
    });
  });

  it('se il locale non esiste mostra l’errore ma resta la barra con indietro', async () => {
    setFakeRpc({ get_venue_detail: [], get_venue_stats: [stats()] });
    await renderApp('ready', '/venue/missing');
    expect(await screen.findByText('venue:loadError')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'venue:title' })).toBeOnTheScreen();
  });
});

describe('scheda di uno spot', () => {
  const SPOT_DETAIL = {
    ...DETAIL,
    venue_id: 'spot-1',
    name: 'Casa di Anna',
    kind: 'spot',
    address: null,
    google_place_id: 'spot:3f1c8a52-7d0e-4a56-9b1f-2c6d8e4a1b90',
  };
  const spotStats = (overrides: Record<string, unknown> = {}) =>
    stats({ going_band: null, maybe_band: null, ...overrides });

  function seedSpot(statsRow: unknown = spotStats()) {
    setFakeRpc({
      get_venue_detail: [SPOT_DETAIL],
      get_venue_stats: [statsRow],
      get_my_declaration: [],
      get_post_target: [],
      get_story_posts: [],
      get_active_cities: [
        { slug: 'milano', name: 'Milano', country: 'IT', lat: 45.46, lng: 9.19, default_zoom: 13 },
      ],
      get_city_map: [],
      get_stories: [],
      get_recommended_venue: [],
      report: null,
    });
  }

  beforeEach(() => {
    jest
      .mocked(Location.getForegroundPermissionsAsync)
      .mockResolvedValue({ granted: false } as never);
  });

  it('sotto k: nome e nota, nessuna fascia, nemmeno "pochi"', async () => {
    seedSpot();
    await renderApp('ready', '/venue/spot-1');
    expect(await screen.findByText('Casa di Anna')).toBeOnTheScreen();
    expect(await screen.findByText('venue:spot.belowK')).toBeOnTheScreen();
    expect(screen.queryByText('ui:band.few')).toBeNull();
    expect(screen.queryByText(/3–10/)).toBeNull();
  });

  it("non mostra l'attribuzione né il link di Google: non è un luogo di Google", async () => {
    seedSpot();
    await renderApp('ready', '/venue/spot-1');
    await screen.findByText('Casa di Anna');
    expect(screen.queryByText('venues:googleAttribution')).toBeNull();
    expect(screen.queryByRole('link', { name: 'venues:openInGoogleMaps' })).toBeNull();
  });

  it('a 3 dichiarazioni compare la fascia e non la nota', async () => {
    seedSpot(spotStats({ going_band: '3–10', maybe_band: 'pochi', ...SHOWN }));
    await renderApp('ready', '/venue/spot-1');
    expect(await screen.findByText('3–10')).toBeOnTheScreen();
    expect(screen.queryByText('venue:spot.belowK')).toBeNull();
  });

  it('si può segnalare lo spot, dopo una conferma', async () => {
    seedSpot();
    await renderApp('ready', '/venue/spot-1');
    await fireEvent.press(await screen.findByRole('button', { name: 'venue:spot.report' }));
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('report', expect.anything());
    await fireEvent.press(await screen.findByRole('button', { name: 'venue:spot.reportConfirm' }));
    expect(await screen.findByText('venue:spot.reported')).toBeOnTheScreen();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('report', {
      p_target_kind: 'spot',
      p_target_id: 'spot-1',
      p_reason: null,
    });
  });

  it('un locale normale non ha il pulsante Segnala', async () => {
    seedBackend();
    await renderApp('ready', '/venue/arena');
    await screen.findByText('Arena Club');
    expect(screen.queryByRole('button', { name: 'venue:spot.report' })).toBeNull();
  });

  it('"Ci vai": la dichiarazione sullo spot si vede come su ogni locale', async () => {
    seedSpot();
    setFakeRpc({
      get_venue_detail: [SPOT_DETAIL],
      get_venue_stats: [spotStats()],
      get_my_declaration: [
        { ...declarationRow('going'), venue_id: 'spot-1', venue_name: 'Casa di Anna' },
      ],
      get_post_target: [],
      get_story_posts: [],
      get_chat_rooms: [],
    });
    await renderApp('ready', '/venue/spot-1');
    expect(await screen.findByText('venue:ctaStatus.going')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'venue:declare.cancel' })).toBeOnTheScreen();
  });
});
