import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import type { ExternalEvent } from '@/features/explore/domain/types';

import { XceedNightCard } from './XceedNightCard';

const night: ExternalEvent = {
  eventId: 'x1',
  title: 'Techno Night',
  venueName: 'Alcatraz',
  venueId: 'v1',
  startsAt: '2026-12-19T22:00:00Z',
  endsAt: '2026-12-20T04:00:00Z',
  imageUrl: null,
  url: 'https://xceed.me/x1',
  genres: ['Techno', 'House'],
  lineup: ['Anna', 'Bob'],
  about: 'Una notte lunga',
  lat: null,
  lng: null,
};

describe('XceedNightCard', () => {
  it('mostra tipo di musica, orari, line-up e descrizione della serata', async () => {
    await render(<XceedNightCard event={night} timeZone="Europe/Rome" />);
    expect(screen.getByText('venue:xceed.label')).toBeOnTheScreen();
    expect(screen.getByText('Techno Night')).toBeOnTheScreen();
    expect(screen.getByText('Techno')).toBeOnTheScreen();
    expect(screen.getByText('House')).toBeOnTheScreen();
    expect(screen.getByText(/venue:xceed\.times.*23:00 – 05:00/)).toBeOnTheScreen();
    expect(screen.getByText(/venue:xceed\.lineup.*Anna, Bob/)).toBeOnTheScreen();
    expect(screen.getByText('Una notte lunga')).toBeOnTheScreen();
  });

  it('il link porta alla serata su Xceed', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<XceedNightCard event={night} timeZone="Europe/Rome" />);
    await fireEvent.press(screen.getByRole('link', { name: /venue:xceed\.open/ }));
    expect(open).toHaveBeenCalledWith('https://xceed.me/x1');
  });

  it('senza generi, line-up e descrizione mostra solo titolo e orario', async () => {
    await render(
      <XceedNightCard
        event={{ ...night, genres: [], lineup: [], about: null }}
        timeZone="Europe/Rome"
      />,
    );
    expect(screen.queryByText(/venue:xceed\.lineup/)).toBeNull();
    expect(screen.getByText(/venue:xceed\.times/)).toBeOnTheScreen();
  });

  it('senza serata non c’è nulla', async () => {
    await render(<XceedNightCard event={null} timeZone="Europe/Rome" />);
    expect(screen.queryByText('venue:xceed.label')).toBeNull();
  });
});
