import { fireEvent, render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';

import { Avatar } from './Avatar';
import { useAvatarViewer } from './avatarViewerStore';
import { HandleText } from './HandleText';

describe('Avatar', () => {
  it('mostra l’iniziale su un cerchio con il bordo dell’intento', async () => {
    await render(<Avatar initial="v" intent="maybe" size={40} />);
    expect(screen.getByText('V', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId('avatar', { includeHiddenElements: true })).toHaveStyle({
      width: 40,
      borderRadius: 20,
      borderColor: colors.maybe,
      backgroundColor: colors.maybeSoft,
    });
  });

  it('funziona anche senza iniziale', async () => {
    await render(<Avatar intent="going" />);
    expect(screen.getByTestId('avatar', { includeHiddenElements: true })).toHaveStyle({
      borderColor: colors.going,
    });
  });
});

describe('Avatar con foto', () => {
  const photo = { uri: 'https://signed.test/a', cacheKey: 'user-1' };

  it('mostra la foto (solo in memoria, con chiave stabile) al posto dell’iniziale', async () => {
    await render(<Avatar intent="going" initial="v" photo={photo} size={80} />);
    const image = screen.getByTestId('avatar-image', { includeHiddenElements: true });
    expect(image.props).toMatchObject({
      cachePolicy: 'memory',
      source: [{ uri: 'https://signed.test/a', cacheKey: 'user-1' }],
    });
    expect(screen.queryByText('V', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('avatar', { includeHiddenElements: true })).toHaveStyle({
      width: 80,
      borderRadius: 40,
    });
  });

  it('senza foto (o se non si carica) torna all’iniziale col colore di sempre', async () => {
    await render(<Avatar intent="maybe" initial="v" photo={photo} />);
    await fireEvent(screen.getByTestId('avatar-image', { includeHiddenElements: true }), 'error', {
      nativeEvent: { error: 'load failed' },
    });
    expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('V', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('un nuovo URL dopo un errore riprova a caricare la foto', async () => {
    const { rerender } = await render(<Avatar intent="maybe" initial="v" photo={photo} />);
    await fireEvent(screen.getByTestId('avatar-image', { includeHiddenElements: true }), 'error', {
      nativeEvent: { error: 'load failed' },
    });
    await rerender(
      <Avatar intent="maybe" initial="v" photo={{ ...photo, uri: 'https://signed.test/b' }} />,
    );
    expect(screen.getByTestId('avatar-image', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});

describe('HandleText', () => {
  it('mostra l’handle con una sola @', async () => {
    await render(<HandleText handle="@lince.rosso" />);
    expect(screen.getByText('@lince.rosso')).toBeOnTheScreen();
  });
});

describe('Avatar ingrandibile', () => {
  const photo = { uri: 'https://signed.test/a', cacheKey: 'user-1' };
  beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

  it('senza il prop enlarge non reagisce a nulla (marker della mappa, avatar decorativi)', async () => {
    await render(<Avatar intent="going" initial="v" photo={photo} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('avatar', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('enlarge="tap": il tocco apre la foto, con etichetta "Ingrandisci foto"', async () => {
    await render(<Avatar intent="going" initial="v" photo={photo} enlarge="tap" />);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:avatar.enlarge' }));
    expect(useAvatarViewer.getState().photo).toEqual(photo);
  });

  it('enlarge="longPress": la pressione lunga apre la foto, il tocco fa l’azione della riga', async () => {
    const onPress = jest.fn();
    await render(
      <Avatar intent="going" initial="v" photo={photo} enlarge="longPress" onPress={onPress} />,
    );
    const avatar = screen.getByRole('button', { name: 'ui:avatar.enlarge' });
    expect(avatar.props.accessibilityHint).toBe('ui:avatar.enlargeHint');
    await fireEvent.press(avatar);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(useAvatarViewer.getState().photo).toBeNull();
    await fireEvent(avatar, 'longPress');
    expect(useAvatarViewer.getState().photo).toEqual(photo);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('l’azione di accessibilità "Ingrandisci foto" apre la foto', async () => {
    await render(<Avatar intent="going" initial="v" photo={photo} enlarge="longPress" />);
    const avatar = screen.getByRole('button', { name: 'ui:avatar.enlarge' });
    expect(avatar.props.accessibilityActions).toEqual([
      { name: 'enlarge', label: 'ui:avatar.enlarge' },
    ]);
    await fireEvent(avatar, 'accessibilityAction', { nativeEvent: { actionName: 'enlarge' } });
    expect(useAvatarViewer.getState().photo).toEqual(photo);
  });

  it('con la sola iniziale (nessuna foto concessa) non c’è nulla da ingrandire', async () => {
    await render(<Avatar intent="going" initial="v" enlarge="tap" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(useAvatarViewer.getState().photo).toBeNull();
  });

  it('se la foto non si carica torna l’iniziale e non si ingrandisce più', async () => {
    await render(<Avatar intent="going" initial="v" photo={photo} enlarge="tap" />);
    await fireEvent(screen.getByTestId('avatar-image', { includeHiddenElements: true }), 'error', {
      nativeEvent: { error: 'load failed' },
    });
    expect(screen.queryByRole('button')).toBeNull();
  });
});
