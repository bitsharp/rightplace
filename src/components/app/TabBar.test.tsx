import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, heights, radius, spacing } from '@/theme/tokens';

import { TAB_NAMES, TabBar } from './TabBar';
import { tabBarBottom } from './tabBarInset';

const me = { initial: 'l' };
// The Avatar hides itself from screen readers (the tab carries the label): look into it explicitly.
const HIDDEN = { includeHiddenElements: true } as const;

describe('TabBar flottante', () => {
  it('ha le 5 voci in ordine, solo icone: le etichette sono accessibili ma non visibili', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    expect(TAB_NAMES).toEqual(['map', 'friends', 'chat', 'feed', 'profile']);
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual(
      TAB_NAMES.map((name) => `common:tabs.${name}`),
    );
    TAB_NAMES.forEach((name) => expect(screen.queryByText(`common:tabs.${name}`)).toBeNull());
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
    await fireEvent.press(screen.getByRole('tab', { name: 'common:tabs.chat' }));
    expect(onSelect).toHaveBeenCalledWith('chat');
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
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} badges={{ chat: 14 }} />);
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

describe('TabBar: tasto + crea serata al centro (Miro, dic 2026)', () => {
  it('sta in mezzo alle voci, tra Amici e Chat', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} onCreate={jest.fn()} />);
    const bar = screen.getByTestId('tab-bar');
    const order = bar.children.map((child) =>
      typeof child === 'string' ? child : (child.props.testID ?? child.props.accessibilityLabel),
    );
    expect(order).toEqual([
      'common:tabs.map',
      'common:tabs.friends',
      'tab-create',
      'common:tabs.chat',
      'common:tabs.feed',
      'common:tabs.profile',
    ]);
  });

  it('è un bottone con l’etichetta accessibile e un’area di tocco di almeno 44', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} onCreate={jest.fn()} />);
    const button = screen.getByRole('button', { name: 'common:tabs.create' });
    expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(
      heights.minTapTarget,
    );
    expect(screen.getByTestId('tab-create-circle')).toHaveStyle({
      backgroundColor: colors.primary,
    });
  });

  it('il tocco chiama onCreate e non cambia voce', async () => {
    const onCreate = jest.fn();
    const onSelect = jest.fn();
    await render(<TabBar active="feed" onSelect={onSelect} me={me} onCreate={onCreate} />);
    await fireEvent.press(screen.getByRole('button', { name: 'common:tabs.create' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('senza onCreate il tasto non c’è', async () => {
    await render(<TabBar active="map" onSelect={jest.fn()} me={me} />);
    expect(screen.queryByTestId('tab-create')).toBeNull();
  });
});
