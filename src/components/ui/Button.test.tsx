import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { View } from 'react-native';

import { colors, heights, radius } from '@/theme/tokens';

import { Button } from './Button';

describe('Button', () => {
  beforeEach(() => jest.clearAllMocks());

  it('mostra la label ed esegue l’azione al tocco', async () => {
    const onPress = jest.fn();
    await render(<Button label="auth:signIn.cta" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'auth:signIn.cta' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('mostra un elemento a sinistra della label, nascosto agli screen reader', async () => {
    await render(<Button label="x" onPress={jest.fn()} leading={<View testID="logo" />} />);
    expect(screen.getByTestId('logo', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'x' })).toBeOnTheScreen();
  });

  it('durante il caricamento sostituisce anche l’elemento a sinistra con lo spinner', async () => {
    await render(<Button label="x" loading onPress={jest.fn()} leading={<View testID="logo" />} />);
    expect(screen.queryByTestId('logo')).toBeNull();
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
  });

  it('è viola e alto 56 nella variante primaria grande', async () => {
    await render(<Button label="x" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({
      backgroundColor: colors.going,
      height: heights.button,
    });
  });

  it('è una pill in tutte le misure', async () => {
    const { rerender } = await render(<Button label="x" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ borderRadius: radius.pill });
    await rerender(<Button label="x" size="md" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ borderRadius: radius.pill });
  });

  it('è solo a contorno viola, senza riempimento, nella variante secondaria e alto 44 in misura media', async () => {
    await render(<Button label="x" variant="secondary" size="md" onPress={jest.fn()} />);
    const button = screen.getByRole('button');
    expect(button).toHaveStyle({
      borderWidth: 1.5,
      borderColor: colors.primary,
      height: heights.buttonMedium,
    });
    expect(button).not.toHaveStyle({ backgroundColor: colors.going });
  });

  it('è piena ciano nella variante creator e a contorno neutro nella variante ghost', async () => {
    const { rerender } = await render(<Button label="x" variant="creator" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ backgroundColor: colors.maybe });
    await rerender(<Button label="x" variant="ghost" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).toHaveStyle({ borderColor: colors.border });
  });

  it('non esegue l’azione se disabilitato', async () => {
    const onPress = jest.fn();
    await render(<Button label="x" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('durante il caricamento mostra lo spinner, resta occupato e ignora i tocchi', async () => {
    const onPress = jest.fn();
    await render(<Button label="x" onPress={onPress} loading />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toBeBusy();
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
  });

  it('vibra con il feedback di conferma quando richiesto', async () => {
    await render(<Button label="x" onPress={jest.fn()} feedback="confirm" />);
    await fireEvent.press(screen.getByRole('button'));
    expect(Haptics.notificationAsync).toHaveBeenCalled();
  });

  it('non vibra di default', async () => {
    await render(<Button label="x" onPress={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it('dice al lettore di schermo quando è il bottone scelto', async () => {
    const { rerender } = await render(<Button label="x" onPress={jest.fn()} selected />);
    expect(screen.getByRole('button')).toBeSelected();
    await rerender(<Button label="x" onPress={jest.fn()} />);
    expect(screen.getByRole('button')).not.toBeSelected();
  });
});
