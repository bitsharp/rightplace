import { fireEvent, render, screen } from '@testing-library/react-native';

import { FriendsSpotsToggle } from './FriendsSpotsToggle';

const button = () => screen.getByRole('button', { name: 'map:friendsSpots.a11y' });

describe('FriendsSpotsToggle', () => {
  it('da spento è un bottone rotondo di 52 con la sola icona', async () => {
    await render(<FriendsSpotsToggle on={false} onToggle={jest.fn()} />);
    expect(button()).toHaveStyle({ minWidth: 52, height: 52, borderRadius: 999 });
    expect(button()).not.toBeSelected();
    expect(screen.queryByText('map:friendsSpots.label')).toBeNull();
  });

  it('da acceso è selezionato e dice cosa sta mostrando la mappa', async () => {
    await render(<FriendsSpotsToggle on onToggle={jest.fn()} />);
    expect(button()).toBeSelected();
    expect(screen.getByText('map:friendsSpots.label')).toBeOnTheScreen();
  });

  it('un tocco chiama il gestore', async () => {
    const onToggle = jest.fn();
    await render(<FriendsSpotsToggle on={false} onToggle={onToggle} />);
    await fireEvent.press(button());
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
