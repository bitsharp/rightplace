import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { heights, spacing } from '@/theme/tokens';

import { tabBarBottom, tabBarInset, useTabBarInset } from './tabBarInset';

function Probe() {
  return <Text testID="inset">{String(useTabBarInset())}</Text>;
}

describe('tabBarInset', () => {
  it('la barra sta sopra la safe area con un margine', () => {
    expect(tabBarBottom(34)).toBe(34 + spacing.sm);
  });

  it('lo spazio da lasciare ai contenuti è barra + margini + safe area', () => {
    expect(tabBarInset(34)).toBe(34 + spacing.sm + heights.tabBar + spacing.sm);
    expect(tabBarInset(0)).toBeGreaterThan(heights.tabBar);
  });

  it('l’hook legge la safe area in basso del dispositivo', async () => {
    const initialMetrics = {
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, left: 0, right: 0, bottom: 34 },
    };
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <Probe />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('inset')).toHaveTextContent(String(tabBarInset(34)));
  });
});
