import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderApp } from '@/test/appFlows';
import { setFakeRpc, setFakeTable } from '@/test/fakeSupabase';

const animateToRegion = jest.requireMock<{ __animateToRegion: jest.Mock }>(
  'react-native-maps',
).__animateToRegion;

const venueRow = {
  id: 'v1',
  name: 'Bar Brera',
  kind: 'bar',
  address: null,
  google_place_id: 'place-v1',
  is_active: true,
  cities: { slug: 'milano', name: 'Milano' },
};

const detailRow = {
  venue_id: 'v1',
  name: 'Bar Brera',
  kind: 'bar',
  address: 'Via Test 1',
  opening_hours: null,
  google_place_id: 'place-v1',
  lat: 45.472,
  lng: 9.187,
  city_slug: 'milano',
  city_name: 'Milano',
  country: 'IT',
  timezone: 'Europe/Rome',
  taxi_number: null,
};

const found = () => screen.queryByTestId('marker-found', { includeHiddenElements: true });

async function searchAndShowOnMap() {
  await act(async () => router.push('/search'));
  await fireEvent.press(await screen.findByRole('button', { name: /^Bar Brera/ }));
  await fireEvent.press(await screen.findByRole('button', { name: 'venues:showOnMap' }));
}

// Luca, Dec 31: a venue found with the search must be visible on our map, not only through the Google Maps link.
describe('locale cercato, visto sulla mappa', () => {
  beforeEach(() => {
    animateToRegion.mockClear();
    setFakeTable('venues', [venueRow]);
    // get_city_map has no row for this venue: nobody goes there tonight, so it has no marker of its own.
    setFakeRpc({
      get_active_cities: [
        { slug: 'milano', name: 'Milano', country: 'IT', lat: 45.46, lng: 9.19, default_zoom: 13 },
      ],
      get_venue_detail: [detailRow],
    });
  });

  it('dal dettaglio torna alla mappa, centrata sul locale col suo nome, e ci resta', async () => {
    await renderApp('ready', '/map');
    await searchAndShowOnMap();
    await waitFor(() => expect(found()).toBeTruthy());
    expect(found()).toHaveProp('coordinate', { latitude: 45.472, longitude: 9.187 });
    expect(screen.getByText('Bar Brera')).toBeOnTheScreen();
    expect(animateToRegion.mock.calls.at(-1)?.[0]).toMatchObject({
      latitude: 45.472,
      longitude: 9.187,
    });
    expect(screen).toHavePathname('/map');
    // Search and venue page are gone: the map is the one already open, not a second copy on top.
    expect(router.canGoBack()).toBe(false);
  });

  it('il tocco sul locale trovato riapre il dettaglio, anche una seconda volta si può rivedere sulla mappa', async () => {
    await renderApp('ready', '/map');
    await searchAndShowOnMap();
    await waitFor(() => expect(found()).toBeTruthy());
    const moves = animateToRegion.mock.calls.length;
    await fireEvent.press(screen.getByTestId('tap-marker-found', { includeHiddenElements: true }));
    await waitFor(() => expect(screen).toHavePathname('/venue/v1'));
    await fireEvent.press(await screen.findByRole('button', { name: 'venues:showOnMap' }));
    await waitFor(() => expect(screen).toHavePathname('/map'));
    expect(animateToRegion.mock.calls.length).toBe(moves + 1);
  });

  it('partendo da un’altra tab porta comunque alla mappa', async () => {
    await renderApp('ready', '/feed');
    await act(async () => router.push('/venue/v1'));
    await fireEvent.press(await screen.findByRole('button', { name: 'venues:showOnMap' }));
    await waitFor(() => expect(found()).toBeTruthy());
    expect(screen).toHavePathname('/map');
  });
});
