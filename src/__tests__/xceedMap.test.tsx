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
