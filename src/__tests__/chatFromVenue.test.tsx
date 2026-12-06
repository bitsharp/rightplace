import { screen, waitFor, fireEvent } from '@testing-library/react-native';

import { seedChatBackend } from '@/test/chatBackend';
import { renderApp } from '@/test/appFlows';
import { fakeSupabase } from '@/test/fakeSupabase';
import type { FakeRoom } from '@/test/chatBackend';

const ARENA = { room_id: 'r1', venue_id: 'arena', venue_name: 'Arena Club' };

const rpcCalls = (name: string) =>
  fakeSupabase.rpc.mock.calls.filter(([called]) => called === name);

describe('dal locale', () => {
  const DETAIL = {
    venue_id: 'arena',
    name: 'Arena Club',
    kind: 'club',
    address: 'Via Test 1, Milano',
    opening_hours: null,
    google_place_id: 'ChIJabc',
    lat: 45.46,
    lng: 9.19,
    city_slug: 'milano',
    city_name: 'Milano',
    country: 'IT',
    timezone: 'Europe/Rome',
    taxi_number: '+39 02 8585',
  };
  const STATS = {
    going_band: 'pochi',
    maybe_band: 'pochi',
    avg_age: null,
    female_pct: null,
    male_pct: null,
    other_pct: null,
    friends: [],
    is_sponsored: false,
  };

  it('"Vai alla chat" porta alla stanza del locale se ho una stanza lì', async () => {
    seedChatBackend({ rooms: [ARENA] });
    const base = fakeSupabase.rpc.getMockImplementation();
    fakeSupabase.rpc.mockImplementation(async (name: string, args?: unknown) => {
      if (name === 'get_venue_detail') return { data: [DETAIL], error: null };
      if (name === 'get_venue_stats') return { data: [STATS], error: null };
      return base ? base(name, args) : { data: null, error: null };
    });
    await renderApp('ready', '/venue/arena');
    await fireEvent.press(await screen.findByText('chat:goToChat'));
    expect(
      await screen.findByRole('header', { name: 'chat:venueTitle({"venue":"Arena Club"})' }),
    ).toBeOnTheScreen();
  });

  it('senza una stanza in quel locale il bottone non compare', async () => {
    seedChatBackend({ rooms: [{ ...ARENA, venue_id: 'altro' }] });
    const base = fakeSupabase.rpc.getMockImplementation();
    fakeSupabase.rpc.mockImplementation(async (name: string, args?: unknown) => {
      if (name === 'get_venue_detail') return { data: [DETAIL], error: null };
      if (name === 'get_venue_stats') return { data: [STATS], error: null };
      return base ? base(name, args) : { data: null, error: null };
    });
    await renderApp('ready', '/venue/arena');
    expect(await screen.findByText('Arena Club')).toBeOnTheScreen();
    await waitFor(() => expect(rpcCalls('get_my_chat_rooms').length).toBeGreaterThan(0));
    expect(screen.queryByText('chat:goToChat')).toBeNull();
  });

  describe('subito dopo la dichiarazione', () => {
    const declarationRow = (intent: string) => ({
      declaration_id: 'd1',
      venue_id: 'arena',
      venue_name: 'Arena Club',
      event_id: null,
      intent,
      expires_at: '2099-01-01T04:00:00Z',
    });

    // Like the server: the room appears with the first declaration.
    function seedDeclaring(options: { declared?: string; roomOnDeclare?: boolean }) {
      const rooms: FakeRoom[] = options.declared && options.roomOnDeclare !== false ? [ARENA] : [];
      let mine = options.declared ? declarationRow(options.declared) : null;
      seedChatBackend({ rooms });
      const base = fakeSupabase.rpc.getMockImplementation();
      fakeSupabase.rpc.mockImplementation(async (name: string, args?: unknown) => {
        if (name === 'get_venue_detail') return { data: [DETAIL], error: null };
        if (name === 'get_venue_stats') return { data: [STATS], error: null };
        if (name === 'get_my_declaration') return { data: mine ? [mine] : [], error: null };
        if (name === 'declare') {
          mine = declarationRow((args as { p_intent: string }).p_intent);
          if (options.roomOnDeclare !== false) rooms.push(ARENA);
          return { data: 'd1', error: null };
        }
        return base ? base(name, args) : { data: null, error: null };
      });
    }

    it('dichiarando "Ci vado" compare "Vai alla chat" senza aprire il foglio, e porta alla stanza', async () => {
      seedDeclaring({});
      await renderApp('ready', '/venue/arena');
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:declare.going' }));
      const chat = await screen.findByRole('button', { name: 'chat:goToChat' });
      // the "La tua serata" sheet no longer opens by itself
      expect(screen.queryByText('venue:declare.label')).toBeNull();
      expect(screen.queryByText(/venue:yourNight/)).toBeNull();
      await waitFor(() => expect(chat).toBeEnabled());
      await fireEvent.press(chat);
      expect(
        await screen.findByRole('header', { name: 'chat:venueTitle({"venue":"Arena Club"})' }),
      ).toBeOnTheScreen();
    });

    it('anche dichiarando "Forse" si può andare alla chat', async () => {
      seedDeclaring({});
      await renderApp('ready', '/venue/arena');
      await fireEvent.press(await screen.findByRole('button', { name: 'venue:declare.maybe' }));
      expect(await screen.findByRole('button', { name: 'chat:goToChat' })).toBeOnTheScreen();
    });

    it('riaprendo il dettaglio dopo aver già dichiarato lì il bottone c’è, con i bottoni piccoli', async () => {
      seedDeclaring({ declared: 'going' });
      await renderApp('ready', '/venue/arena');
      expect(await screen.findByRole('button', { name: 'chat:goToChat' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'venue:declare.maybe' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'venue:declare.cancel' })).toBeOnTheScreen();
    });

    it('se la stanza non c’è, finita l’attesa il bottone sparisce e restano gli altri', async () => {
      seedDeclaring({ declared: 'going', roomOnDeclare: false });
      await renderApp('ready', '/venue/arena');
      await waitFor(() => expect(rpcCalls('get_my_chat_rooms').length).toBeGreaterThan(0));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'chat:goToChat' })).toBeNull(),
      );
      expect(screen.getByRole('button', { name: 'venue:declare.cancel' })).toBeOnTheScreen();
    });
  });
});
