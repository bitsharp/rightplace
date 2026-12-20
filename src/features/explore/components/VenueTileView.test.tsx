import { fireEvent, render, screen } from '@testing-library/react-native';

import type { VenueTile } from '../domain/types';

import { VenueTileView } from './VenueTileView';

const tile: VenueTile = {
  venueId: 'alcatraz',
  name: 'Alcatraz',
  kind: 'live',
  postCount: 0,
  newCount: 0,
  lastPostAt: null,
  coverPostId: null,
  coverPhotoUrl: 'https://lh3.googleusercontent.com/broken',
};

describe('VenueTileView', () => {
  it('se la foto del locale non si carica mostra una foto di serata, mai un riquadro nero', async () => {
    await render(
      <VenueTileView
        tile={tile}
        size={120}
        coverUri={tile.coverPhotoUrl ?? undefined}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.queryByTestId('venue-tile-placeholder')).toBeNull();
    await fireEvent(screen.getByTestId('venue-tile-photo'), 'error', {
      nativeEvent: { error: 'x' },
    });
    expect(screen.getByTestId('venue-tile-placeholder')).toBeOnTheScreen();
  });
});
