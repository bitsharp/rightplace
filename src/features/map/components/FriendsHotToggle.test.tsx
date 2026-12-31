import { fireEvent, render, screen } from '@testing-library/react-native';

import { FriendsHotToggle } from './FriendsHotToggle';

const button = () => screen.getByRole('button', { name: 'map:friendsHot.a11y' });

describe('FriendsHotToggle', () => {
  it('da spento è un bottone rotondo di 52 con la sola icona', async () => {
    await render(<FriendsHotToggle on={false} onToggle={jest.fn()} />);
    expect(button()).toHaveStyle({ minWidth: 52, height: 52, borderRadius: 999 });
    expect(button()).not.toBeSelected();
    expect(screen.queryByText('map:friendsHot.label')).toBeNull();
  });

  it('da acceso è selezionato e dice cosa sta mostrando la mappa', async () => {
    await render(<FriendsHotToggle on onToggle={jest.fn()} />);
    expect(button()).toBeSelected();
    expect(screen.getByText('map:friendsHot.label')).toBeOnTheScreen();
  });

  it('un tocco chiama il gestore', async () => {
    const onToggle = jest.fn();
    await render(<FriendsHotToggle on={false} onToggle={onToggle} />);
    await fireEvent.press(button());
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
