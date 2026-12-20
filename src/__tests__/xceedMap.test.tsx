import { screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { renderApp } from '@/test/appFlows';
import { setFakeRpc } from '@/test/fakeSupabase';

const inAnHour = new Date(Date.now() + 60 * 60 * 1000).toISOString();

const night = (id: string, venueId: string | null) => ({
  event_id: id,
  title: `Serata ${id}`,
  venue_name: 'Alcatraz',
  venue_id: venueId,
  starts_at: inAnHour,
  ends_at: null,
  image_url: 'https://images.xceed.me/p.jpg',
  url: `https://xceed.me/${id}`,
  source: 'xceed',
  genres: ['Techno'],
  lineup: [],
  about: null,
  lat: 45.49,
  lng: 9.18,
});

describe.each(['ios', 'android'] as const)('mappa con serate Xceed di stasera (%s)', (os) => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', os));

  it('si apre e disegna le serate', async () => {
    setFakeRpc({
      get_active_cities: [
        { slug: 'milano', name: 'Milano', country: 'IT', lat: 45.46, lng: 9.19, default_zoom: 13 },
      ],
      get_external_events: [night('x1', 'v1'), night('x2', 'v1'), night('x3', null)],
    });
    await renderApp('ready', '/map');
    await waitFor(() =>
      expect(screen.getByTestId('marker-xceed-x1', { includeHiddenElements: true })).toBeTruthy(),
    );
    expect(screen.getByTestId('marker-xceed-x3', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('serata Xceed in un locale che ha già un punto caldo', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'ios'));

  it('mette il pallino sul bordo del punto caldo invece di un pallino a parte che resterebbe nascosto', async () => {
    setFakeRpc({
      get_active_cities: [
        { slug: 'milano', name: 'Milano', country: 'IT', lat: 45.46, lng: 9.19, default_zoom: 13 },
      ],
      get_city_map: [
        {
          venue_id: 'v1',
          name: 'Gate',
          kind: 'club',
          lat: 45.49,
          lng: 9.18,
          typical_level: 3,
          going_band: '10–20',
          maybe_band: 'pochi',
          is_hot_spot: true,
          is_sponsored: false,
          friends_going: null,
          friends_going_ids: null,
          friends_count: null,
          is_spot: false,
        },
      ],
      get_external_events: [night('x1', 'v1'), night('x2', 'v2')],
    });
    await renderApp('ready', '/map');
    await waitFor(() =>
      expect(screen.getByTestId('hot-spot-xceed', { includeHiddenElements: true })).toBeTruthy(),
    );
    expect(screen.queryByTestId('marker-xceed-x1', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('marker-xceed-x2', { includeHiddenElements: true })).toBeTruthy();
  });
});
