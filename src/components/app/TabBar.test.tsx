import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, heights, radius, spacing } from '@/theme/tokens';

import { AnchorRegistryContext, createAnchorRegistry } from '@/features/tour/anchorRegistry';
import { mockMeasureInWindow, resetMeasureInWindow } from '@/test/measure';

import { BAR_TABS, TAB_ICONS, TAB_NAMES, TabBar } from './TabBar';
import { tabBarBottom } from './tabBarInset';

const me = { initial: 'l' };
// The Avatar hides itself from screen readers (the tab carries the label): look into it explicitly.
const HIDDEN = { includeHiddenElements: true } as const;

describe('TabBar flottante', () => {
  it('la tab dei locali ha la lente, come Esplora di Instagram', () => {
    expect(TAB_ICONS.friends).toBe('search');
  });

  it('ha 4 voci in ordine, solo icone: la chat è salita nella barra in alto (Miro, dic 2026)', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    expect(BAR_TABS).toEqual(['map', 'friends', 'feed', 'profile']);
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual(
      BAR_TABS.map((name) => `common:tabs.${name}`),
    );
    BAR_TABS.forEach((name) => expect(screen.queryByText(`common:tabs.${name}`)).toBeNull());
  });

  it('la chat resta una schermata delle tab, solo senza voce nella barra', () => {
    expect(TAB_NAMES).toContain('chat');
  });

  it('il "+" sta al centro, tra Amici e Feed, e apre il post (Miro, dic 2026)', async () => {
    const onPost = jest.fn();
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} onPost={onPost} />);
    const labels = screen
      .getAllByRole(/tab|button/)
      .map((node) => node.props.accessibilityLabel as string);
    expect(labels).toEqual([
      'common:tabs.map',
      'common:tabs.friends',
      'common:tabs.post',
      'common:tabs.feed',
      'common:tabs.profile',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'common:tabs.post' }));
    expect(onPost).toHaveBeenCalled();
  });

  it('senza onPost il "+" non c’è', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    expect(screen.queryByRole('button', { name: 'common:tabs.post' })).toBeNull();
  });

  it('il "+" si segnala alla guida quando si può postare', async () => {
    mockMeasureInWindow({ x: 160, y: 780, width: 56, height: 56 });
    const registry = createAnchorRegistry();
    await render(
      <AnchorRegistryContext.Provider value={registry}>
        <TabBar active="map" onSelect={jest.fn()} me={me} onPost={jest.fn()} postHighlight />
      </AnchorRegistryContext.Provider>,
    );
    expect(registry.rectOf('topbar.plus')).toEqual({ x: 160, y: 780, width: 56, height: 56 });
    resetMeasureInWindow();
  });

  it('è una pillola staccata dai bordi: assoluta, margine laterale e dal fondo', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    const bar = StyleSheet.flatten(screen.getByTestId('tab-bar').props.style);
    expect(bar).toMatchObject({
      height: heights.tabBar,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.tabBar,
    });
    const dock = StyleSheet.flatten(screen.getByTestId('tab-bar-dock').props.style);
    expect(dock).toMatchObject({
      position: 'absolute',
      left: spacing.lg,
      right: spacing.lg,
      bottom: tabBarBottom(0),
    });
  });

  it('la distanza dal fondo include la safe area del dispositivo', async () => {
    const initialMetrics = {
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, left: 0, right: 0, bottom: 34 },
    };
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <TabBar active="map" onSelect={jest.fn()} me={me} />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('tab-bar-dock')).toHaveStyle({ bottom: tabBarBottom(34) });
  });

  it('segna la voce attiva: selected e pillola di sfondo più chiara solo su quella', async () => {
    await render(<TabBar active="feed" onSelect={jest.fn()} me={me} />);
    expect(screen.getByRole('tab', { name: 'common:tabs.feed' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'common:tabs.map' })).not.toBeSelected();
    expect(screen.getByTestId('tab-pill-feed')).toHaveStyle({ backgroundColor: colors.tabActive });
    expect(screen.getByTestId('tab-pill-map')).not.toHaveStyle({
      backgroundColor: colors.tabActive,
    });
  });

  it('ogni voce ha un’area di tocco di almeno 44', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    screen.getAllByRole('tab').forEach((tab) => {
      const style = StyleSheet.flatten(tab.props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(heights.minTapTarget);
    });
  });

  it('notifica la voce toccata', async () => {
    const onSelect = jest.fn();
    await render(<TabBar active="map" onSelect={onSelect} me={me} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'common:tabs.feed' }));
    expect(onSelect).toHaveBeenCalledWith('feed');
  });
});

describe('TabBar: ultima voce = il mio avatar', () => {
  it('senza foto mostra l’iniziale', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={{ initial: 'l' }} />);
    expect(screen.getByText('L', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByTestId('avatar-image', HIDDEN)).toBeNull();
  });

  it('con la foto mostra la foto', async () => {
    const photo = { uri: 'https://signed.test/me', cacheKey: 'me' };
    await render(<TabBar active="map" onSelect={jest.fn()} me={{ initial: 'l', photo }} />);
    expect(screen.getByTestId('avatar-image', HIDDEN).props.source).toEqual([
      { uri: photo.uri, cacheKey: 'me' },
    ]);
  });

  it('quando il profilo è attivo l’avatar ha l’anello colore primario', async () => {
    await render(<TabBar active="profile" onSelect={jest.fn()} me={me} />);
    expect(screen.getByTestId('tab-avatar-ring')).toHaveStyle({ borderColor: colors.primary });
  });

  it('da inattivo l’anello è trasparente', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    expect(screen.getByTestId('tab-avatar-ring')).toHaveStyle({ borderColor: 'transparent' });
  });

  it('senza dati del profilo ricade sull’icona', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} />);
    expect(screen.getByRole('tab', { name: 'common:tabs.profile' })).toBeOnTheScreen();
    expect(screen.queryByTestId('tab-avatar-ring')).toBeNull();
  });
});

describe('TabBar: pallino con il numero', () => {
  it('mostra il numero sulla voce con la descrizione per i lettori di schermo', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} badges={{ friends: 3 }} />);
    expect(screen.getByLabelText('common:tabBadge({"count":3})')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
  });

  it('non mostra nulla senza conteggi', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} badges={{ friends: 0 }} />);
    TAB_NAMES.forEach((name) => expect(screen.queryByTestId(`tab-badge-${name}`)).toBeNull());
  });

  it('oltre 9 mostra 9+', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} badges={{ friends: 14 }} />);
    expect(screen.getByText('9+')).toBeOnTheScreen();
  });

  it('il pallino usa il colore dei badge dai token', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} badges={{ friends: 2 }} />);
    expect(screen.getByTestId('tab-badge-friends')).toHaveStyle({
      backgroundColor: colors.badge,
    });
  });

  it('è grande almeno 18, centra il testo e nessun contenitore lo ritaglia', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} badges={{ friends: 3 }} />);
    const badge = StyleSheet.flatten(screen.getByTestId('tab-badge-friends').props.style);
    expect(badge.minWidth).toBeGreaterThanOrEqual(18);
    expect(badge).toMatchObject({ alignItems: 'center', justifyContent: 'center' });
    let node = screen.getByTestId('tab-badge-friends').parent;
    while (node) {
      expect(StyleSheet.flatten(node.props.style)?.overflow).not.toBe('hidden');
      node = node.parent;
    }
  });
});

describe('isTabName', () => {
  it('riconosce solo le 5 voci della tab bar', () => {
    const { isTabName } = jest.requireActual<typeof import('./TabBar')>('./TabBar');
    expect(isTabName('feed')).toBe(true);
    expect(isTabName('venue')).toBe(false);
  });
});
