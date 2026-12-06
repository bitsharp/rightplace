import { fireEvent, render, screen } from '@testing-library/react-native';

import type { BusiestVenue } from '../api';

import { MapBottomPanel } from './MapBottomPanel';

const busiest: BusiestVenue[] = [
  {
    venueId: 'v1',
    name: 'Tocqueville 13',
    kind: 'club',
    typicalLevel: 3,
    photoUrl: null,
    goingBand: '20–30',
    maybeBand: '3–10',
  },
];

const base = {
  loadFailed: false,
  friendVenues: [],
  avatarUrls: {},
  featured: null,
  you: null,
  sponsored: null,
  recommended: null,
  declaration: null,
  busiest,
  busiestNow: new Date('2026-11-27T12:00:00Z'),
  onOpenVenue: jest.fn(),
  onSelectBusiest: jest.fn(),
};

describe('MapBottomPanel: "I più animati"', () => {
  it('mostra la card', async () => {
    await render(<MapBottomPanel {...base} />);
    expect(screen.getByText('map:busiest.title({"day":"venerdì"})')).toBeOnTheScreen();
  });

  it('senza righe non la mostra', async () => {
    await render(<MapBottomPanel {...base} busiest={[]} />);
    expect(screen.queryByText(/map:busiest/)).not.toBeOnTheScreen();
  });

  it('il tap su una card passa da onSelectBusiest (prima la mappa), non apre subito il dettaglio', async () => {
    const onSelectBusiest = jest.fn();
    const onOpenVenue = jest.fn();
    await render(
      <MapBottomPanel {...base} onSelectBusiest={onSelectBusiest} onOpenVenue={onOpenVenue} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Tocqueville 13' }));
    expect(onSelectBusiest).toHaveBeenCalledWith('v1');
    expect(onOpenVenue).not.toHaveBeenCalled();
  });
});

describe('MapBottomPanel: amici per locale', () => {
  const friendVenues = [
    {
      venueId: 'v1',
      name: 'Arena Club',
      handles: ['volpe.viola'],
      friendIds: ['u-volpe'],
      count: 1,
    },
  ];

  it('con amici dichiarati li elenca sotto la mappa, insieme alla card dei più animati', async () => {
    await render(<MapBottomPanel {...base} friendVenues={friendVenues} />);
    expect(screen.getByText('Arena Club')).toBeOnTheScreen();
    expect(screen.getByText('map:busiest.title({"day":"venerdì"})')).toBeOnTheScreen();
  });

  it('senza amici dichiarati non mostra nessuna lista né messaggio', async () => {
    await render(<MapBottomPanel {...base} />);
    expect(screen.queryByText('Arena Club')).not.toBeOnTheScreen();
    expect(screen.queryByText(/friendsEmpty/)).not.toBeOnTheScreen();
  });
});
