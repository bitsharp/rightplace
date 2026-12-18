import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Linking, StyleSheet } from 'react-native';

import { PostCard } from './PostCard';

const baseProps = {
  handle: 'volpe.viola',
  meta: 'Arena Club',
  tone: 'going' as const,
  daysLeft: 6,
  likeCount: 12,
  liked: false,
  commentCount: 3,
  onToggleLike: jest.fn(),
  onOpenComments: jest.fn(),
};

describe('PostCard', () => {
  beforeEach(() => jest.clearAllMocks());

  it('mostra autore, locale e scadenza in giorni', async () => {
    await render(<PostCard {...baseProps} />);
    expect(screen.getByText('@volpe.viola')).toBeOnTheScreen();
    expect(screen.getByText('Arena Club')).toBeOnTheScreen();
    expect(screen.getByText('ui:post.expires({"count":6})')).toBeOnTheScreen();
  });

  it('senza foto profilo mostra l’iniziale dell’autore', async () => {
    await render(<PostCard {...baseProps} />);
    expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('V', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('con la foto profilo la mostra al posto dell’iniziale', async () => {
    await render(
      <PostCard {...baseProps} avatarPhoto={{ uri: 'https://signed.test/a/u1', cacheKey: 'u1' }} />,
    );
    expect(screen.getByTestId('avatar-image', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText('V', { includeHiddenElements: true })).toBeNull();
  });

  it('mostra la didascalia solo se presente', async () => {
    const { rerender } = await render(<PostCard {...baseProps} />);
    expect(screen.queryByTestId('post-caption')).not.toBeOnTheScreen();
    await rerender(<PostCard {...baseProps} caption="Si inizia!" />);
    expect(screen.getByText('Si inizia!')).toBeOnTheScreen();
  });

  it('un post di solo testo mostra il testo al posto della foto, senza segnaposto sfumato', async () => {
    await render(<PostCard {...baseProps} kind="text" caption="Che serata!" />);
    expect(screen.getByTestId('text-post-panel')).toBeOnTheScreen();
    expect(screen.getByText('Che serata!')).toBeOnTheScreen();
    expect(screen.queryByTestId('photo-placeholder', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('post-caption')).toBeNull();
  });

  it('un post con foto tiene la foto e la didascalia sotto', async () => {
    await render(<PostCard {...baseProps} caption="Si inizia!" />);
    expect(screen.queryByTestId('text-post-panel')).toBeNull();
    expect(
      screen.getByTestId('photo-placeholder', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('post-caption')).toBeOnTheScreen();
  });

  it('mostra like e commenti', async () => {
    await render(<PostCard {...baseProps} />);
    expect(screen.getByText('12')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
  });

  it('mette il like con feedback aptico', async () => {
    const onToggleLike = jest.fn();
    await render(<PostCard {...baseProps} onToggleLike={onToggleLike} />);
    const like = screen.getByRole('button', { name: 'ui:post.like' });
    expect(like).not.toBeSelected();
    await fireEvent.press(like);
    expect(onToggleLike).toHaveBeenCalled();
    expect(Haptics.notificationAsync).toHaveBeenCalled();
  });

  it('segnala il like già messo', async () => {
    await render(<PostCard {...baseProps} liked />);
    expect(screen.getByRole('button', { name: 'ui:post.like' })).toBeSelected();
  });

  it('apre i commenti dal contatore', async () => {
    const onOpenComments = jest.fn();
    await render(<PostCard {...baseProps} onOpenComments={onOpenComments} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:post.comments' }));
    expect(onOpenComments).toHaveBeenCalled();
  });

  it('sotto le azioni mostra la riga "Piace a…" e il tocco apre chi ha messo like', async () => {
    const onOpenLikers = jest.fn();
    await render(
      <PostCard {...baseProps} likeLine="Piace a @gatto.blu" onOpenLikers={onOpenLikers} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Piace a @gatto.blu' }));
    expect(onOpenLikers).toHaveBeenCalledTimes(1);
  });

  it('il tocco lungo sulla riga "Piace a…" apre chi ha messo like', async () => {
    const onOpenLikers = jest.fn();
    await render(
      <PostCard {...baseProps} likeLine="Piace a @gatto.blu" onOpenLikers={onOpenLikers} />,
    );
    await fireEvent(screen.getByRole('button', { name: 'Piace a @gatto.blu' }), 'longPress');
    expect(onOpenLikers).toHaveBeenCalledTimes(1);
  });

  it('il tocco lungo sul cuore apre chi ha messo like senza cambiare il like', async () => {
    const onOpenLikers = jest.fn();
    await render(<PostCard {...baseProps} likeLine="12 like" onOpenLikers={onOpenLikers} />);
    await fireEvent(screen.getByRole('button', { name: 'ui:post.like' }), 'longPress');
    expect(onOpenLikers).toHaveBeenCalledTimes(1);
    expect(baseProps.onToggleLike).not.toHaveBeenCalled();
  });

  it('senza like non c’è la riga', async () => {
    await render(<PostCard {...baseProps} likeCount={0} />);
    expect(screen.queryByTestId('post-like-line')).toBeNull();
  });

  it('il tocco lungo sul post apre le azioni di moderazione', async () => {
    const onLongPress = jest.fn();
    await render(<PostCard {...baseProps} onLongPress={onLongPress} />);
    await fireEvent(screen.getByTestId('post-card'), 'longPress');
    expect(onLongPress).toHaveBeenCalled();
  });

  it('con la foto passa a PhotoFrame la chiave di cache in memoria', async () => {
    await render(
      <PostCard
        {...baseProps}
        caption="Si inizia!"
        photoUri="https://signed.test/a"
        photoCacheKey="p1"
      />,
    );
    expect(screen.getByLabelText('Si inizia!').props).toMatchObject({
      cachePolicy: 'memory',
      source: [{ uri: 'https://signed.test/a', cacheKey: 'p1' }],
    });
  });

  it('senza foto mostra il segnaposto', async () => {
    await render(<PostCard {...baseProps} />);
    expect(
      screen.getByTestId('photo-placeholder', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });
});

describe('PostCard: link nella didascalia', () => {
  it('un link nella didascalia è toccabile e apre il browser', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<PostCard {...baseProps} caption="foto su www.example.com/a" />);
    await fireEvent.press(screen.getByRole('link'));
    expect(Linking.openURL).toHaveBeenCalledWith('https://www.example.com/a');
  });
});

describe('PostCard: foto', () => {
  it('un tocco sulla foto la apre, senza mettere like', async () => {
    const onOpenPhoto = jest.fn();
    const onToggleLike = jest.fn();
    await render(<PostCard {...baseProps} onToggleLike={onToggleLike} onOpenPhoto={onOpenPhoto} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:photoViewer.open' }));
    expect(onOpenPhoto).toHaveBeenCalledTimes(1);
    expect(onToggleLike).not.toHaveBeenCalled();
  });

  it('senza foto da aprire (post di solo testo) non offre il bottone', async () => {
    await render(<PostCard {...baseProps} />);
    expect(screen.queryByRole('button', { name: 'ui:photoViewer.open' })).toBeNull();
  });
});

describe('PostCard: profilo dell’autore', () => {
  const LABEL = 'ui:profileLink.open({"handle":"@volpe.viola"})';

  it('il tocco su avatar e su @handle apre il profilo dell’autore', async () => {
    const onOpenAuthor = jest.fn();
    await render(<PostCard {...baseProps} onOpenAuthor={onOpenAuthor} />);
    const links = screen.getAllByRole('link', { name: LABEL });
    expect(links).toHaveLength(2);
    await fireEvent.press(links[0] as never);
    await fireEvent.press(links[1] as never);
    expect(onOpenAuthor).toHaveBeenCalledTimes(2);
  });

  it('senza onOpenAuthor non ci sono link', async () => {
    await render(<PostCard {...baseProps} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('l’area di tocco è di almeno 44 punti', async () => {
    await render(<PostCard {...baseProps} onOpenAuthor={jest.fn()} />);
    for (const link of screen.getAllByRole('link', { name: LABEL })) {
      const { minHeight, minWidth } = StyleSheet.flatten(link.props.style) ?? {};
      expect(Math.max(minHeight ?? 0, minWidth ?? 0)).toBeGreaterThanOrEqual(44);
    }
  });

  it('il tocco sulla foto resta il visore e non apre il profilo', async () => {
    const onOpenAuthor = jest.fn();
    const onOpenPhoto = jest.fn();
    await render(
      <PostCard
        {...baseProps}
        onOpenAuthor={onOpenAuthor}
        onOpenPhoto={onOpenPhoto}
        photoUri="https://x.test/p.jpg"
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'ui:photoViewer.open' }));
    expect(onOpenPhoto).toHaveBeenCalledTimes(1);
    expect(onOpenAuthor).not.toHaveBeenCalled();
  });
});
