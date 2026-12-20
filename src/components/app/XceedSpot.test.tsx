import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

import { XceedSpot } from './XceedSpot';

describe('XceedSpot', () => {
  it('ha lo stesso viola dei punti caldi', async () => {
    await render(<XceedSpot title="Techno Night" venueName="Alcatraz" />);
    const dot = StyleSheet.flatten(
      screen.getByTestId('xceed-spot', { includeHiddenElements: true }).props.style,
    );
    expect(dot.borderColor).toBe(colors.going);
    expect(dot.backgroundColor).toBe(colors.goingTint);
  });

  it('non mostra numeri né etichette', async () => {
    await render(<XceedSpot title="Techno Night" venueName="Alcatraz" />);
    expect(screen.queryByText(/\d/)).toBeNull();
  });

  it('apre la serata al tocco', async () => {
    const onPress = jest.fn();
    await render(<XceedSpot title="Techno Night" venueName="Alcatraz" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalled();
  });
});
