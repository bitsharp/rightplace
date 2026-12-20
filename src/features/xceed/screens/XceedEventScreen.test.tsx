import { screen } from '@testing-library/react-native';

import { renderApp } from '@/test/appFlows';
import { setFakeRpc } from '@/test/fakeSupabase';

const night = {
  event_id: 'x1',
  title: 'Open Air',
  venue_name: 'Parco Nord',
  venue_id: null,
  starts_at: '2026-12-19T22:00:00+00:00',
  ends_at: null,
  image_url: 'https://images.xceed.me/p.jpg',
  url: 'https://xceed.me/x1',
  source: 'xceed',
  genres: ['House'],
  lineup: [],
  about: null,
  lat: 45.5,
  lng: 9.2,
};

describe('pagina di una serata Xceed senza locale', () => {
  it('mostra locandina e dettagli della serata', async () => {
    setFakeRpc({ get_external_events: [night] });
    await renderApp('ready', '/xceed/x1');
    expect(await screen.findByText('Open Air')).toBeOnTheScreen();
    expect(screen.getByText('House')).toBeOnTheScreen();
    expect(screen.getByTestId('venue-cover-image-poster')).toBeOnTheScreen();
  });

  it('se la serata non c’è più lo dice', async () => {
    setFakeRpc({ get_external_events: [] });
    await renderApp('ready', '/xceed/x1');
    expect(await screen.findByText('venue:xceed.missing')).toBeOnTheScreen();
  });
});
