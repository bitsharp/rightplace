import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { renderApp } from '@/test/appFlows';
import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';

const tile = (id: string, name: string, newCount = 0) => ({
  venue_id: id,
  name,
  kind: 'club',
  post_count: newCount,
  new_count: newCount,
  last_post_at: null,
  cover_post_id: null,
  cover_photo_url: null,
});

const post = (id: string, caption: string) => ({
  post_id: id,
  author_id: 'u-volpe',
  author_handle: 'volpe.viola',
  venue_name: 'Arena Club',
  night_date: '2026-12-18',
  caption,
  has_photo: false,
  visible_from: '2026-12-19T05:00:00+00:00',
  expires_at: '2026-12-26T05:00:00+00:00',
  like_count: 0,
  comment_count: 0,
  liked_by_me: false,
  is_mine: false,
});

const creatorEvent = (isSponsored: boolean) => ({
  event_id: 'c1',
  name: 'Notte Techno',
  venue_id: 'arena',
  venue_name: 'Arena Club',
  venue_kind: 'club',
  lat: 45.46,
  lng: 9.19,
  starts_at: '2026-12-19T22:00:00Z',
  ends_at: '2026-12-20T04:00:00Z',
  going_band: 'pochi',
  maybe_band: 'pochi',
  is_sponsored: isSponsored,
  timezone: 'Europe/Rome',
});

const xceed = {
  event_id: 'x1',
  title: 'Friday Night',
  venue_name: 'The Beach',
  venue_id: null,
  starts_at: '2026-12-19T22:00:00+00:00',
  ends_at: null,
  image_url: null,
  url: 'https://xceed.me/en/milano/event/friday-night/1',
  source: 'xceed',
};

const rpcCalls = (name: string) =>
  fakeSupabase.rpc.mock.calls.filter(([called]) => called === name);

function seed({
  posts = [post('p1', 'Che serata')],
  event = xceed as Record<string, unknown>,
} = {}) {
  setFakeRpc({
    get_active_cities: [
      { slug: 'milano', name: 'Milano', country: 'IT', lat: 45.46, lng: 9.19, default_zoom: 13 },
    ],
    get_venue_feed_grid: [tile('arena', 'Arena Club', 2), tile('bosco', 'Bosco Bar')],
    get_city_events: [
      creatorEvent(true),
      { ...creatorEvent(false), event_id: 'c2', name: 'Non pagata' },
    ],
    get_external_events: [event],
    get_venue_posts: posts,
    mark_venue_feed_seen: null,
    get_following: [],
    count_follow_requests: 0,
  });
}

describe('tab Locali: griglia stile Instagram', () => {
  it('mostra tutti i locali della città, con i post nuovi in evidenza', async () => {
    seed();
    await renderApp('ready', '/friends');
    expect(
      await screen.findByRole('button', {
        name: 'friends:explore.tileA11y({"venue":"Arena Club","count":2})',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'friends:explore.tileA11y({"venue":"Bosco Bar","count":0})',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('venue-tile-new-arena')).toBeOnTheScreen();
    expect(screen.queryByTestId('venue-tile-new-bosco')).toBeNull();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_venue_feed_grid', { p_city_slug: 'milano' });
  });

  it('la sezione si chiama Feed, senza la spiegazione sotto', async () => {
    seed();
    await renderApp('ready', '/friends');
    expect(await screen.findByText('friends:explore.venues')).toBeOnTheScreen();
    expect(screen.queryByText('friends:explore.venuesHint')).toBeNull();
  });

  it('un locale senza foto mostra una foto di serata, mai un riquadro vuoto', async () => {
    seed();
    await renderApp('ready', '/friends');
    expect(await screen.findAllByTestId('venue-tile-placeholder')).toHaveLength(2);
  });

  it('aprendo un locale scorro i suoi post e il locale risulta visto', async () => {
    seed();
    await renderApp('ready', '/friends');
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'friends:explore.tileA11y({"venue":"Arena Club","count":2})',
      }),
    );
    const title = await screen.findByRole('header', { name: 'Arena Club' });
    // a long name is cut on one line instead of running under "Info locale"
    expect(title).toHaveProp('numberOfLines', 1);
    expect(await screen.findByText('Che serata')).toBeOnTheScreen();
    await waitFor(() =>
      expect(rpcCalls('mark_venue_feed_seen')[0]?.[1]).toEqual({ p_venue_id: 'arena' }),
    );
  });

  it('un locale senza post spiega cosa ci comparirà', async () => {
    seed({ posts: [] });
    await renderApp('ready', '/place/bosco?name=Bosco%20Bar');
    expect(await screen.findByText('friends:venuePosts.empty')).toBeOnTheScreen();
  });

  it('sopra la griglia: prima le serate sponsorizzate dei creator, poi quelle di Xceed', async () => {
    seed();
    await renderApp('ready', '/friends');
    expect(await screen.findByText('friends:explore.sponsored')).toBeOnTheScreen();
    expect(screen.getByText('friends:explore.source')).toBeOnTheScreen();
    expect(screen.getByText('Notte Techno')).toBeOnTheScreen();
    expect(screen.queryByText('Non pagata')).toBeNull();
  });

  it('una serata Xceed riporta alla mappa e apre il locale su quella serata', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    seed({ event: { ...xceed, venue_id: 'arena', lat: 45.46, lng: 9.19 } });
    await renderApp('ready', '/friends');
    await fireEvent.press(
      await screen.findByRole('button', { name: /explore\.eventA11y.*Friday Night/ }),
    );
    await waitFor(() => expect(screen).toHavePathname('/map'));
    await waitFor(() => expect(screen).toHavePathname('/venue/arena'), { timeout: 3000 });
    expect(screen).toHaveSearchParams({ id: 'arena', xceed: 'x1' });
    expect(open).not.toHaveBeenCalled();
  });

  it('tornando indietro la mappa non ha più la serata da aprire', async () => {
    seed({ event: { ...xceed, venue_id: 'arena', lat: 45.46, lng: 9.19 } });
    await renderApp('ready', '/friends');
    await fireEvent.press(
      await screen.findByRole('button', { name: /explore\.eventA11y.*Friday Night/ }),
    );
    await waitFor(() => expect(screen).toHavePathname('/venue/arena'), { timeout: 3000 });
    await act(async () => router.back());
    await waitFor(() => expect(screen).toHavePathname('/map'));
    expect(screen).toHaveSearchParams({});
  });

  it('una serata Xceed senza locale apre la sua pagina', async () => {
    seed();
    await renderApp('ready', '/friends');
    await fireEvent.press(
      await screen.findByRole('button', { name: /explore\.eventA11y.*Friday Night/ }),
    );
    await waitFor(() => expect(screen).toHavePathname('/xceed/x1'), { timeout: 3000 });
  });

  it('dalla riga Persone arrivo a richieste, seguiti e contatti', async () => {
    seed();
    await renderApp('ready', '/friends');
    await fireEvent.press(await screen.findByRole('link', { name: /friends:explore\.people/ }));
    expect(await screen.findByText('friends:hint')).toBeOnTheScreen();
  });
});
