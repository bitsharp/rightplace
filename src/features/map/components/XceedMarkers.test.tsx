import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import type { ExternalEvent } from '@/features/explore/domain/types';

import { MapCanvas } from './MapCanvas';

const city = { slug: 'milano', name: 'Milano', lat: 45.4642, lng: 9.19, defaultZoom: 13 };
const noLayers = { hotSpots: [], friendOnly: [], spots: [] };

const night: ExternalEvent = {
  eventId: 'x1',
  title: 'Techno Night',
  venueName: 'Alcatraz',
  venueId: 'v1',
  startsAt: '2026-12-19T22:00:00Z',
  endsAt: null,
  imageUrl: null,
  url: 'https://xceed.me/x1',
  genres: ['Techno'],
  lineup: [],
  about: null,
  lat: 45.49,
  lng: 9.18,
};

describe('serate Xceed sulla mappa', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'ios'));

  it('disegna la serata con il suo nome e al tap la apre', async () => {
    const onOpenXceed = jest.fn();
    await render(
      <MapCanvas
        city={city}
        you={null}
        layers={noLayers}
        onOpenVenue={jest.fn()}
        xceedEvents={[{ event: night, lat: 45.49, lng: 9.18 }]}
        onOpenXceed={onOpenXceed}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: 'ui:xceedSpot.a11y({"title":"Techno Night","venue":"Alcatraz"})',
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('tap-marker-xceed-x1', { includeHiddenElements: true }),
    );
    expect(onOpenXceed).toHaveBeenCalledWith(night);
  });
});
