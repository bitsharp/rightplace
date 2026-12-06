import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { GoToChatButton } from './GoToChatButton';

describe('GoToChatButton', () => {
  beforeEach(() => jest.clearAllMocks());

  it('con la stanza pronta è il bottone "Vai alla chat" e apre la chat con un tocco di feedback', async () => {
    const onPress = jest.fn();
    await render(<GoToChatButton status="ready" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'chat:goToChat' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalled();
  });

  it('mentre la stanza si sta creando mostra il caricamento e non è premibile', async () => {
    const onPress = jest.fn();
    await render(<GoToChatButton status="loading" onPress={onPress} />);
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'chat:goToChat' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'chat:goToChat' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('senza chat disponibile non disegna nulla', async () => {
    await render(<GoToChatButton status="none" onPress={jest.fn()} />);
    expect(screen.toJSON()).toBeNull();
  });
});
